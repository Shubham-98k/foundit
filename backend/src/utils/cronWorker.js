import cron from 'node-cron';
import Item from '../models/Item.js';
import Notification from '../models/Notification.js';

const TEN_MILES_IN_METERS = 16093.44;

/**
 * Matcher logic:
 * Finds 'Found' items created in the last hour,
 * uses $geoNear to find active 'Lost' items within 10 miles of the same category,
 * and creates a Notification for the user who lost the item.
 */
export const runMatcherJob = async (windowMinutes = 60) => {
  console.log(`[Cron Worker] Running hourly Lost & Found matcher (window: ${windowMinutes}m)...`);
  try {
    const timeWindow = new Date(Date.now() - windowMinutes * 60 * 1000);

    // Find 'Found' items created in the last hour (or window)
    const recentFoundItems = await Item.find({
      type: 'Found',
      createdAt: { $gte: timeWindow },
    });

    console.log(`[Cron Worker] Found ${recentFoundItems.length} newly reported 'Found' item(s).`);

    let totalNotificationsCreated = 0;

    for (const foundItem of recentFoundItems) {
      if (!foundItem.location?.coordinates || foundItem.location.coordinates.length !== 2) {
        continue;
      }

      // Geospatial query to find matching 'Lost' items within 10 miles
      const matchingLostItems = await Item.aggregate([
        {
          $geoNear: {
            near: {
              type: 'Point',
              coordinates: foundItem.location.coordinates,
            },
            distanceField: 'distance',
            maxDistance: TEN_MILES_IN_METERS,
            spherical: true,
            query: {
              type: 'Lost',
              category: foundItem.category,
              status: 'Active',
              reportedBy: { $ne: foundItem.reportedBy }, // Don't notify self
            },
          },
        },
      ]);

      for (const lostItem of matchingLostItems) {
        // Prevent duplicate notification for the same match
        const alreadyNotified = await Notification.findOne({
          user: lostItem.reportedBy,
          message: { $regex: foundItem._id.toString() },
        });

        if (!alreadyNotified) {
          const distanceMiles = (lostItem.distance / 1609.344).toFixed(1);
          await Notification.create({
            user: lostItem.reportedBy,
            message: `Smart Match: A found item "${foundItem.title}" (${foundItem.category}) was reported approx. ${distanceMiles} miles from your lost "${lostItem.title}"! [Ref: ${foundItem._id}]`,
          });
          totalNotificationsCreated++;
        }
      }
    }

    console.log(`[Cron Worker] Matcher finished. Created ${totalNotificationsCreated} notification(s).`);
    return totalNotificationsCreated;
  } catch (err) {
    console.error('[Cron Worker] Error executing matcher job:', err.message);
  }
};

/**
 * Initialize hourly cron worker using node-cron
 * Runs every hour at minute 0: '0 * * * *'
 */
export const initCronWorker = () => {
  // Schedule hourly job
  const job = cron.schedule('0 * * * *', async () => {
    await runMatcherJob(60);
  });

  console.log('[Cron Worker] Hourly Lost & Found matching job scheduled (0 * * * *).');
  return job;
};
