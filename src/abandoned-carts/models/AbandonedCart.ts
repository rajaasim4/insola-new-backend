import mongoose, { Schema, Document } from 'mongoose';

export interface IAbandonedCart extends Document {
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
  shippingCost?: number;
  selectedProductId?: number;
  isConverted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const abandonedCartSchema = new Schema<IAbandonedCart>(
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
    shippingCost: { type: Number },
    selectedProductId: { type: Number },
    isConverted: { type: Boolean, default: false },
  },
  { timestamps: true },
);

abandonedCartSchema.index({ email: 1 });
abandonedCartSchema.index({ createdAt: -1 });
abandonedCartSchema.index({ isConverted: 1 });

export const AbandonedCart = mongoose.model<IAbandonedCart>('AbandonedCart', abandonedCartSchema);
