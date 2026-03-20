import { z } from 'zod';

export const createOrderSchema = z.object({
  // User Information
  firstName: z.string().min(1, 'First name is required').trim(),
  lastName: z.string().min(1, 'Last name is required').trim(),
  email: z.string().email('Invalid email address').trim().toLowerCase(),
  phoneNumber: z.string().min(3, 'Phone number is required').trim(),
  
  // Shipping Information
  city: z.string().min(1, 'City is required').trim(),
  streetAddress: z.string().min(1, 'Street address is required').trim(),
  postalCode: z.string().min(1, 'Postal code is required').trim(),
  country: z.string().trim().default('Israel'),
  
  // Order Details
  quantity: z.number().int().min(1, 'Quantity must be at least 1'),
  size: z.string().min(1, 'Size is required').trim(),
  price: z.number().min(0, 'Price must be positive'),
  totalAmount: z.number().min(0, 'Total amount must be positive'),
  shippingCost: z.number().min(0).optional().default(0),
  
  // Transaction Information
  transactionId: z.string().min(1, 'Transaction ID is required'),
  paymentStatus: z.enum(['success', 'failed', 'pending']).default('pending'),
  
  // Order Source
  orderSource: z.enum(['main_checkout', 'upsell', 'downsell']).default('main_checkout'),
  
  // Upsell/Downsell Information
  isUpsell: z.boolean().optional().default(false),
  isDownsell: z.boolean().optional().default(false),
  originalOrderId: z.string().optional(),
  
  // Marketing Preferences
  marketingEmails: z.boolean().optional().default(false),
  marketingSMS: z.boolean().optional().default(false),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
