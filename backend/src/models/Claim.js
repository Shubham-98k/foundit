import mongoose from 'mongoose';

const claimSchema = new mongoose.Schema(
  {
    item: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Item',
      required: [true, 'Claim must reference an item'],
    },
    claimant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Claim must reference a claimant user'],
    },
    message: {
      type: String,
      required: [true, 'Please provide proof or reason for your claim'],
      trim: true,
      maxlength: [1000, 'Message cannot exceed 1000 characters'],
    },
    status: {
      type: String,
      enum: {
        values: ['Pending', 'Approved', 'Rejected'],
        message: 'Status must be Pending, Approved, or Rejected',
      },
      default: 'Pending',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
claimSchema.index({ item: 1, claimant: 1 });
claimSchema.index({ claimant: 1, createdAt: -1 });

const Claim = mongoose.model('Claim', claimSchema);
export default Claim;
