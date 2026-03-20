import mongoose, { Schema, Document } from 'mongoose';

export interface IOrder extends Document {
  // User Information
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  
  // Shipping Information
  city: string;
  streetAddress: string;
  postalCode: string;
  country: string;
  
  // Order Details
  quantity: number;
  size: string;
  price: number;
  totalAmount: number;
  shippingCost?: number;
  
  // Transaction Information
  transactionId: string;
  paymentStatus: 'success' | 'failed' | 'pending';
  
  // Order Source
  orderSource: 'main_checkout' | 'upsell' | 'downsell';
  
  // Upsell/Downsell Information
  isUpsell: boolean;
  isDownsell: boolean;
  originalOrderId?: string; // Reference to original order if this is upsell/downsell
  
  // Marketing Preferences
  marketingEmails: boolean;
  marketingSMS: boolean;
  
  // Timestamps
  createdAt: Date;
  updatedAt: Date;
}

const orderSchema = new Schema<IOrder>(
  {
    // User Information
    firstName: {
      type: String,
      required: true,
      trim: true,
    },
    lastName: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    phoneNumber: {
      type: String,
      required: true,
      trim: true,
    },
    
    // Shipping Information
    city: {
      type: String,
      required: true,
      trim: true,
    },
    streetAddress: {
      type: String,
      required: true,
      trim: true,
    },
    postalCode: {
      type: String,
      required: true,
      trim: true,
    },
    country: {
      type: String,
      required: true,
      default: 'Israel',
      trim: true,
    },
    
    // Order Details
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    size: {
      type: String,
      required: true,
      trim: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    shippingCost: {
      type: Number,
      default: 0,
    },
    
    // Transaction Information
    transactionId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ['success', 'failed', 'pending'],
      required: true,
      default: 'pending',
    },
    
    // Order Source
    orderSource: {
      type: String,
      enum: ['main_checkout', 'upsell', 'downsell'],
      required: true,
      default: 'main_checkout',
    },
    
    // Upsell/Downsell Information
    isUpsell: {
      type: Boolean,
      default: false,
    },
    isDownsell: {
      type: Boolean,
      default: false,
    },
    originalOrderId: {
      type: String,
      index: true,
    },
    
    // Marketing Preferences
    marketingEmails: {
      type: Boolean,
      default: false,
    },
    marketingSMS: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for better query performance
orderSchema.index({ email: 1 });
orderSchema.index({ createdAt: -1 });
orderSchema.index({ paymentStatus: 1 });
orderSchema.index({ orderSource: 1 });

export const Order = mongoose.model<IOrder>('Order', orderSchema);
