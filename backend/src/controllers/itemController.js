import mongoose from 'mongoose';
import Item from '../models/Item.js';
import { getUploadedUrl } from '../middlewares/uploadMiddleware.js';

/**
 * Helper to build rich fuzzy search match conditions for MongoDB queries
 * Handles multi-word splits (e.g., "i phone" -> "iphone"), typos (e.g., "iphne"),
 * and flexible separators.
 */
const buildFuzzyMatchConditions = (q) => {
  const cleanQ = q.trim();
  const tokens = cleanQ.split(/\s+/).filter(Boolean);
  const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  const regexList = [];

  // 1. Direct phrase regex
  regexList.push(new RegExp(escapeRegex(cleanQ), 'i'));

  // 2. Joined tokens without spaces (e.g. "i phone" -> "iphone")
  const joined = tokens.join('');
  if (joined.length >= 2 && joined.toLowerCase() !== cleanQ.toLowerCase()) {
    regexList.push(new RegExp(escapeRegex(joined), 'i'));
  }

  // 3. Flexible delimiter between tokens (e.g. "i[\s_-]*phone")
  if (tokens.length > 1) {
    const flexPattern = tokens.map(escapeRegex).join('[\\s_-]*');
    regexList.push(new RegExp(flexPattern, 'i'));
  }

  // 4. Individual tokens of length >= 3
  tokens.forEach((tok) => {
    if (tok.length >= 3) {
      regexList.push(new RegExp(escapeRegex(tok), 'i'));
    }
    // Typo wildcard pattern for words >= 4 (e.g. "iphne" matches "iphone")
    if (tok.length >= 4) {
      regexList.push(new RegExp(tok.split('').map(escapeRegex).join('.?'), 'i'));
    }
  });

  return {
    $or: [
      ...regexList.map((reg) => ({ title: { $regex: reg.source, $options: 'i' } })),
      ...regexList.map((reg) => ({ description: { $regex: reg.source, $options: 'i' } })),
    ],
  };
};

/**
 * Create a new item (Private)
 */
export const createItem = async (req, res, next) => {
  try {
    const { title, description, category, type, location } = req.body;
    let imageUrl = req.body.imageUrl || '';

    // If file was uploaded via multer/cloudinary
    if (req.file) {
      imageUrl = getUploadedUrl(req);
    }

    const item = await Item.create({
      title,
      description,
      category,
      type,
      location,
      imageUrl,
      reportedBy: req.user._id,
    });

    const populatedItem = await Item.findById(item._id).populate(
      'reportedBy',
      'name email'
    );

    return res.status(201).json({
      success: true,
      message: `${type} item reported successfully.`,
      item: populatedItem,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Public Feed with Aggregation Pipeline
 * Requirement:
 * "Must use an Aggregation Pipeline with Atlas $search for fuzzy keyword matching on title/description,
 *  followed by $geoNear if lng/lat are provided, and $match for standard filters"
 */
export const getItems = async (req, res, next) => {
  try {
    const { q, lng, lat, maxDistance, category, type, status } = req.query;

    const hasCoords =
      lng !== undefined &&
      lat !== undefined &&
      lng !== '' &&
      lat !== '' &&
      !isNaN(parseFloat(lng)) &&
      !isNaN(parseFloat(lat));

    // Construct standard filter conditions
    const matchConditions = {};
    if (type) matchConditions.type = type;
    if (category) matchConditions.category = category;
    if (status) {
      matchConditions.status = status;
    } else {
      matchConditions.status = 'Active'; // Default to active items in feed
    }

    // 1. Primary aggregation pipeline per requirements
    const pipeline = [];

    // Stage 1: Atlas $search for fuzzy keyword matching on title/description
    if (q && q.trim()) {
      const cleanQ = q.trim();
      const tokens = cleanQ.split(/\s+/).filter(Boolean);
      const joined = tokens.join('');
      const searchTerms = [cleanQ];
      if (joined.length >= 2 && joined !== cleanQ) {
        searchTerms.push(joined);
      }
      tokens.forEach((t) => {
        if (t.length >= 3 && !searchTerms.includes(t)) {
          searchTerms.push(t);
        }
      });

      pipeline.push({
        $search: {
          index: 'default',
          compound: {
            should: [
              {
                text: {
                  query: searchTerms,
                  path: 'title',
                  fuzzy: { maxEdits: 2, prefixLength: 0 },
                  score: { boost: { value: 3 } },
                },
              },
              {
                text: {
                  query: searchTerms,
                  path: 'description',
                  fuzzy: { maxEdits: 2, prefixLength: 0 },
                },
              },
            ],
            minimumShouldMatch: 1,
          },
        },
      });
    }

    // Stage 2: followed by $geoNear if lng/lat are provided
    if (hasCoords) {
      pipeline.push({
        $geoNear: {
          near: {
            type: 'Point',
            coordinates: [parseFloat(lng), parseFloat(lat)],
          },
          distanceField: 'distance',
          spherical: true,
          maxDistance: maxDistance ? parseFloat(maxDistance) : 50000, // 50km default
        },
      });
    }

    // Stage 3: $match for standard filters
    if (Object.keys(matchConditions).length > 0) {
      pipeline.push({ $match: matchConditions });
    }

    // Populate reporter
    pipeline.push(
      {
        $lookup: {
          from: 'users',
          localField: 'reportedBy',
          foreignField: '_id',
          as: 'reporter',
        },
      },
      {
        $unwind: {
          path: '$reporter',
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $project: {
          title: 1,
          description: 1,
          category: 1,
          type: 1,
          location: 1,
          imageUrl: 1,
          status: 1,
          createdAt: 1,
          updatedAt: 1,
          distance: 1,
          reportedBy: {
            _id: '$reporter._id',
            name: '$reporter.name',
            email: '$reporter.email',
          },
        },
      }
    );

    // If no geoNear distance sorting was applied, sort by newest
    if (!hasCoords) {
      pipeline.push({ $sort: { createdAt: -1 } });
    }

    let items;
    try {
      items = await Item.aggregate(pipeline);
    } catch (pipelineErr) {
      // Graceful fallback for local MongoDB instances where Atlas $search or stage ordering isn't supported
      console.warn(
        `[Item Feed] Atlas search pipeline error (${pipelineErr.message}). Using local aggregation fallback.`
      );

      const fallbackPipeline = [];

      if (hasCoords) {
        // In standard MongoDB, $geoNear must be stage 0
        const geoQuery = { ...matchConditions };
        if (q && q.trim()) {
          const fuzzyQuery = buildFuzzyMatchConditions(q);
          geoQuery.$and = [fuzzyQuery];
        }

        fallbackPipeline.push({
          $geoNear: {
            near: {
              type: 'Point',
              coordinates: [parseFloat(lng), parseFloat(lat)],
            },
            distanceField: 'distance',
            spherical: true,
            maxDistance: maxDistance ? parseFloat(maxDistance) : 50000,
            query: geoQuery,
          },
        });
      } else {
        const fallbackMatch = { ...matchConditions };
        if (q && q.trim()) {
          const fuzzyMatch = buildFuzzyMatchConditions(q);
          fallbackMatch.$and = [fuzzyMatch];
        }
        fallbackPipeline.push({ $match: fallbackMatch });
        fallbackPipeline.push({ $sort: { createdAt: -1 } });
      }

      fallbackPipeline.push(
        {
          $lookup: {
            from: 'users',
            localField: 'reportedBy',
            foreignField: '_id',
            as: 'reporter',
          },
        },
        {
          $unwind: {
            path: '$reporter',
            preserveNullAndEmptyArrays: true,
          },
        },
        {
          $project: {
            title: 1,
            description: 1,
            category: 1,
            type: 1,
            location: 1,
            imageUrl: 1,
            status: 1,
            createdAt: 1,
            updatedAt: 1,
            distance: 1,
            reportedBy: {
              _id: '$reporter._id',
              name: '$reporter.name',
              email: '$reporter.email',
            },
          },
        }
      );

      items = await Item.aggregate(fallbackPipeline);
    }

    return res.status(200).json({
      success: true,
      count: items.length,
      items,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Get item by ID (Public)
 */
export const getItemById = async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id).populate(
      'reportedBy',
      'name email'
    );
    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Item not found.',
      });
    }

    return res.status(200).json({
      success: true,
      item,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Get items reported by current user (Private)
 */
export const getMyItems = async (req, res, next) => {
  try {
    const items = await Item.find({ reportedBy: req.user._id }).sort({
      createdAt: -1,
    });

    return res.status(200).json({
      success: true,
      count: items.length,
      items,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Update item (Private, owner only)
 */
export const updateItem = async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Item not found.',
      });
    }

    if (!item.reportedBy.equals(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: You are not authorized to edit this item.',
      });
    }

    const { title, description, category, type, status, location } = req.body;

    if (title !== undefined) item.title = title;
    if (description !== undefined) item.description = description;
    if (category !== undefined) item.category = category;
    if (type !== undefined) item.type = type;
    if (status !== undefined) item.status = status;
    if (location !== undefined) {
      if (typeof location === 'string') {
        try {
          item.location = JSON.parse(location);
        } catch {
          item.location = location;
        }
      } else {
        item.location = location;
      }
    }

    if (req.file) {
      item.imageUrl = getUploadedUrl(req);
    } else if (req.body.imageUrl !== undefined) {
      item.imageUrl = req.body.imageUrl;
    }

    await item.save();

    const updated = await Item.findById(item._id).populate(
      'reportedBy',
      'name email'
    );

    return res.status(200).json({
      success: true,
      message: 'Item updated successfully.',
      item: updated,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Delete item (Private, owner only)
 */
export const deleteItem = async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Item not found.',
      });
    }

    if (!item.reportedBy.equals(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: You are not authorized to delete this item.',
      });
    }

    await item.deleteOne();

    return res.status(200).json({
      success: true,
      message: 'Item removed successfully.',
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Get dashboard statistics: total lost, total found, active items
 */
export const getItemStats = async (req, res, next) => {
  try {
    const [totalLost, totalFound, activeItems, resolvedItems] = await Promise.all([
      Item.countDocuments({ type: 'Lost' }),
      Item.countDocuments({ type: 'Found' }),
      Item.countDocuments({ status: 'Active' }),
      Item.countDocuments({ status: 'Resolved' }),
    ]);

    return res.status(200).json({
      success: true,
      stats: {
        totalLost,
        totalFound,
        activeItems,
        resolvedItems,
      },
    });
  } catch (err) {
    next(err);
  }
};
