import Claim from '../models/Claim.js';
import Item from '../models/Item.js';
import Notification from '../models/Notification.js';
import { sendClaimApprovedEmail } from '../services/emailService.js';

/**
 * Submit a claim for an item (Private)
 * Rule: Users cannot claim their own items.
 */
export const createClaim = async (req, res, next) => {
  try {
    const { item: itemId, message } = req.body;

    const item = await Item.findById(itemId);
    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Item not found.',
      });
    }

    if (item.status === 'Resolved') {
      return res.status(400).json({
        success: false,
        message: 'This item has already been marked as Resolved and cannot be claimed.',
      });
    }

    // Check: users cannot claim their own items
    if (item.reportedBy.equals(req.user._id)) {
      return res.status(400).json({
        success: false,
        message: 'You cannot submit a claim for an item you reported.',
      });
    }

    // Check if user already submitted a pending or approved claim for this item
    const existingClaim = await Claim.findOne({
      item: itemId,
      claimant: req.user._id,
      status: { $in: ['Pending', 'Approved'] },
    });

    if (existingClaim) {
      return res.status(400).json({
        success: false,
        message: 'You already have an active claim submitted for this item.',
      });
    }

    const claim = await Claim.create({
      item: itemId,
      claimant: req.user._id,
      message,
    });

    // Notify the item reporter of a new incoming claim
    await Notification.create({
      user: item.reportedBy,
      message: `New claim submitted for your item "${item.title}" by ${req.user.name}.`,
    });

    const populatedClaim = await Claim.findById(claim._id)
      .populate('claimant', 'name email')
      .populate('item', 'title category type imageUrl status');

    return res.status(201).json({
      success: true,
      message: 'Claim submitted successfully.',
      claim: populatedClaim,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Get all claims for an item (Private, owner only)
 */
export const getClaimsByItem = async (req, res, next) => {
  try {
    const { itemId } = req.params;

    const item = await Item.findById(itemId);
    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Item not found.',
      });
    }

    // Owner check
    if (!item.reportedBy.equals(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: You can only view claims for items you reported.',
      });
    }

    const claims = await Claim.find({ item: itemId })
      .populate('claimant', 'name email')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: claims.length,
      itemTitle: item.title,
      itemStatus: item.status,
      claims,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Get claims submitted by the current user (Private)
 */
export const getMyClaims = async (req, res, next) => {
  try {
    const claims = await Claim.find({ claimant: req.user._id })
      .populate('item', 'title category type imageUrl status reportedBy')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: claims.length,
      claims,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Update claim status (Approve/Reject) (Private, owner only)
 * Requirements:
 * "PUT /claims/:id (Private, approve/reject, automatically update Item status to Resolved on approval and send Brevo email to claimant)."
 */
export const updateClaimStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body; // 'Approved' | 'Rejected'

    const claim = await Claim.findById(id).populate('claimant', 'name email');
    if (!claim) {
      return res.status(404).json({
        success: false,
        message: 'Claim not found.',
      });
    }

    const item = await Item.findById(claim.item);
    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Associated item not found.',
      });
    }

    // Verify current user is the owner of the item
    if (!item.reportedBy.equals(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: Only the reporter of the item can approve or reject claims.',
      });
    }

    claim.status = status;
    await claim.save();

    if (status === 'Approved') {
      // 1. Automatically update Item status to Resolved on approval
      item.status = 'Resolved';
      await item.save();

      // 2. Reject other pending claims for this item
      await Claim.updateMany(
        { item: item._id, _id: { $ne: claim._id }, status: 'Pending' },
        { status: 'Rejected' }
      );

      // 3. Create notification for claimant
      await Notification.create({
        user: claim.claimant._id,
        message: `Your claim for "${item.title}" has been APPROVED! The item is now marked as Resolved.`,
      });

      // 4. Send Brevo SMTP email to claimant
      sendClaimApprovedEmail({
        toEmail: claim.claimant.email,
        claimantName: claim.claimant.name,
        itemTitle: item.title,
        itemType: item.type,
        message: `Reporter ${req.user.name} approved your claim for "${item.title}". Contact: ${req.user.email}`,
      }).catch((emailErr) => {
        console.error('[Email] Background dispatch error:', emailErr.message);
      });
    } else if (status === 'Rejected') {
      // Create notification for claimant
      await Notification.create({
        user: claim.claimant._id,
        message: `Your claim for "${item.title}" was declined by the reporter.`,
      });
    }

    return res.status(200).json({
      success: true,
      message: `Claim status updated to ${status}. Item status is now ${item.status}.`,
      claim,
      itemStatus: item.status,
    });
  } catch (err) {
    next(err);
  }
};
