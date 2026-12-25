import mongoose from 'mongoose';

const itemSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Please provide an item title'],
      trim: true,
      maxlength: [150, 'Title cannot exceed 150 characters'],
    },
    description: {
      type: String,
      required: [true, 'Please provide a detailed description'],
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    category: {
      type: String,
      required: [true, 'Please specify an item category'],
      enum: [
        'Electronics',
        'Wallets & Bags',
        'Keys',
        'Pets',
        'Documents',
        'Clothing & Accessories',
        'Jewelry',
        'Other',
      ],
      default: 'Other',
    },
    type: {
      type: String,
      required: [true, 'Please specify item type (Lost or Found)'],
      enum: {
        values: ['Lost', 'Found'],
        message: 'Type must be either "Lost" or "Found"',
      },
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
        required: true,
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        required: true,
        validate: {
          validator: function (coords) {
            return (
              Array.isArray(coords) &&
              coords.length === 2 &&
              coords[0] >= -180 &&
              coords[0] <= 180 &&
              coords[1] >= -90 &&
              coords[1] <= 90
            );
          },
          message: 'Invalid coordinates: [longitude (-180 to 180), latitude (-90 to 90)]',
        },
      },
    },
    imageUrl: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: ['Active', 'Resolved'],
      default: 'Active',
      required: true,
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Item must be linked to a reporter'],
    },
  },
  {
    timestamps: true,
  }
);

// 2dsphere index for geospatial queries
itemSchema.index({ location: '2dsphere' });
// Compound text index for standard MongoDB fallback
itemSchema.index({ title: 'text', description: 'text' });
// Status, type, category compound index for filtering
itemSchema.index({ status: 1, type: 1, category: 1, createdAt: -1 });

const Item = mongoose.model('Item', itemSchema);
export default Item;
