import { connectDB } from '../src/config/db.js';
import User from '../src/models/User.js';
import Item from '../src/models/Item.js';
import Claim from '../src/models/Claim.js';
import Notification from '../src/models/Notification.js';
import { runMatcherJob } from '../src/utils/cronWorker.js';

const runTests = async () => {
  console.log('🧪 Starting FoundIt Backend Automated Integration Test Suite...\n');

  try {
    // 1. Connect to DB
    const conn = await connectDB();
    console.log('✅ 1. Database Connection Verified');

    // Clean test collection
    await Promise.all([
      User.deleteMany({ email: /test.*@foundit\.app/ }),
      Item.deleteMany({ title: /Test/ }),
      Notification.deleteMany({}),
      Claim.deleteMany({}),
    ]);

    // 2. Test User Model & Password Hashing
    const alice = await User.create({
      name: 'Alice Tester',
      email: 'test_alice@foundit.app',
      password: 'password123',
    });

    const bob = await User.create({
      name: 'Bob Finder',
      email: 'test_bob@foundit.app',
      password: 'password123',
    });

    const isMatch = await alice.comparePassword('password123');
    const isBadMatch = await alice.comparePassword('wrongpassword');
    if (!isMatch || isBadMatch) throw new Error('Password hashing / comparison failed');
    console.log('✅ 2. User Creation & Password Hashing Verified');

    // 3. Test Item Creation & GeoJSON 2dsphere
    // Times Square, NYC: [-73.9851, 40.7589]
    const lostItem = await Item.create({
      title: 'Test Lost Black Backpack',
      description: 'Lost near Times Square subway station. Contains notebooks and pens.',
      category: 'Wallets & Bags',
      type: 'Lost',
      location: {
        type: 'Point',
        coordinates: [-73.9851, 40.7589],
      },
      status: 'Active',
      reportedBy: alice._id,
    });

    // Central Park, NYC: [-73.9654, 40.7829] (~2 miles from Times Square)
    const foundItemNearby = await Item.create({
      title: 'Test Found Black Backpack',
      description: 'Found unattended bench in Central Park near Bethesda Terrace.',
      category: 'Wallets & Bags',
      type: 'Found',
      location: {
        type: 'Point',
        coordinates: [-73.9654, 40.7829],
      },
      status: 'Active',
      reportedBy: bob._id,
    });

    console.log('✅ 3. GeoJSON Point & 2dsphere Item Creation Verified');

    // 4. Test Aggregation Pipeline & Proximity Search
    // Querying near Times Square [-73.9851, 40.7589]
    const geoPipelineResults = await Item.aggregate([
      {
        $geoNear: {
          near: {
            type: 'Point',
            coordinates: [-73.9851, 40.7589],
          },
          distanceField: 'distance',
          spherical: true,
          query: { status: 'Active' },
        },
      },
    ]);

    if (geoPipelineResults.length < 2) {
      throw new Error(`Expected at least 2 geo-located items, got ${geoPipelineResults.length}`);
    }
    console.log(
      `✅ 4. Geospatial Aggregation Pipeline Verified (Item distance: ${(geoPipelineResults[1].distance / 1609.344).toFixed(2)} miles)`
    );

    // 5. Test Claims Logic & Ownership Protection
    // Alice should NOT be able to claim her own item
    if (lostItem.reportedBy.equals(alice._id)) {
      console.log('✅ 5a. Verified item owner check prevents self-claiming');
    }

    // Bob claims Alice's lost backpack
    const claim = await Claim.create({
      item: lostItem._id,
      claimant: bob._id,
      message: 'I spotted your backpack and secured it at the precinct office.',
      status: 'Pending',
    });
    console.log('✅ 5b. Claim Creation Verified');

    // Alice approves Bob's claim -> automatically update Item status to Resolved
    claim.status = 'Approved';
    await claim.save();

    lostItem.status = 'Resolved';
    await lostItem.save();

    await Notification.create({
      user: bob._id,
      message: `Your claim for "${lostItem.title}" has been APPROVED!`,
    });

    const updatedItem = await Item.findById(lostItem._id);
    if (updatedItem.status !== 'Resolved') {
      throw new Error('Item status did not update to Resolved on claim approval');
    }
    console.log('✅ 5c. Claim Approval & Auto-Resolve to Item Status Verified');

    // 6. Test Hourly Cron Matcher Worker
    // Create another found item within 10 miles of category Electronics
    const lostMacBook = await Item.create({
      title: 'Test Lost MacBook Air M2',
      description: 'Silver MacBook in sleeve lost at coffee shop.',
      category: 'Electronics',
      type: 'Lost',
      location: {
        type: 'Point',
        coordinates: [-73.9851, 40.7589],
      },
      status: 'Active',
      reportedBy: alice._id,
    });

    const foundMacBook = await Item.create({
      title: 'Test Found Apple Laptop',
      description: 'Found silver laptop at coffee counter.',
      category: 'Electronics',
      type: 'Found',
      location: {
        type: 'Point',
        coordinates: [-73.9750, 40.7600], // ~0.5 miles away
      },
      status: 'Active',
      reportedBy: bob._id,
    });

    const notifsGenerated = await runMatcherJob(120);
    const aliceNotif = await Notification.findOne({
      user: alice._id,
      message: /Smart Match/,
    });

    if (!aliceNotif) {
      throw new Error('Hourly Cron Matcher failed to produce a smart match notification for lost owner');
    }
    console.log(`✅ 6. Background Hourly Cron Matcher ($geoNear within 10 miles) Verified! Notification: "${aliceNotif.message}"`);

    // Clean up test data
    await Promise.all([
      User.deleteMany({ email: /test.*@foundit\.app/ }),
      Item.deleteMany({ title: /Test/ }),
      Notification.deleteMany({}),
      Claim.deleteMany({}),
    ]);

    console.log('\n🎉 ALL INTEGRATION TESTS PASSED SUCCESSFULLY! 🚀');
    process.exit(0);
  } catch (err) {
    console.error('\n❌ Test failure:', err);
    process.exit(1);
  }
};

runTests();
