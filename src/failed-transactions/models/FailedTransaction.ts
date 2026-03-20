import mongoose, { Schema, Document } from 'mongoose';

export interface IFailedTransaction extends Document {
  firstName?: string;
  lastName?: string;
  email?: string;
  phoneNumber?: string;
  city?: string;
  streetAddress?: string;
  postalCode?: string;
  country?: string;
  quantity?: number;
  size?: string;
  price?: number;
  totalAmount?: number;
  shippingCost?: number;
  errorMessage?: string;
  createdAt: Date;
  updatedAt: Date;
}

const failedTransactionSchema = new Schema<IFailedTransaction>(
  {
    firstName: { type: String, trim: true },
    lastName: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true },
    phoneNumber: { type: String, trim: true },
    city: { type: String, trim: true },
    streetAddress: { type: String, trim: true },
    postalCode: { type: String, trim: true },
    country: { type: String, trim: true },
    quantity: { type: Number },
    size: { type: String, trim: true },
    price: { type: Number },
    totalAmount: { type: Number },
    shippingCost: { type: Number },
    errorMessage: { type: String, trim: true },
  },
  { timestamps: true },
);

failedTransactionSchema.index({ createdAt: -1 });
failedTransactionSchema.index({ email: 1 });

export const FailedTransaction = mongoose.model<IFailedTransaction>('FailedTransaction', failedTransactionSchema);
