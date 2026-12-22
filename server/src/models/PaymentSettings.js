import mongoose from 'mongoose';

const paymentSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'default',
      unique: true,
    },
    upiId: {
      type: String,
      trim: true,
      default: '',
    },
    payeeName: {
      type: String,
      trim: true,
      default: 'Sahitya Bhavan',
    },
    qrImage: {
      url: { type: String, default: '' },
      publicId: { type: String, default: '' },
    },
    instructions: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: 'Pay via UPI/QR and upload the payment screenshot with UTR number for verification.',
    },
    // Monthly fee amount per class (1–12) used when generating MonthlyFee rows.
    // Empty by default so no invented fee is ever shown to students.
    monthlyFeeByClass: {
      type: Map,
      of: Number,
      default: () => new Map(),
    },
  },
  { timestamps: true }
);

export const PaymentSettings = mongoose.model('PaymentSettings', paymentSettingsSchema);
