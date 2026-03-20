import { Router } from 'express';
import { asyncHandler } from '../../shared/http/asyncHandler.js';
import { authMiddleware } from '../../admin/middleware/authMiddleware.js';
import { AbandonedCart } from '../models/AbandonedCart.js';

export const abandonedCartsRouter = Router();

// Upsert abandoned cart (public - called as user fills the form)
abandonedCartsRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const {
      firstName, lastName, email, phoneNumber,
      city, streetAddress, postalCode, country,
      quantity, size, price, shippingCost, selectedProductId,
    } = req.body;

    const normalizedEmail = typeof email === 'string' && email.trim() ? email.toLowerCase().trim() : undefined;

    const data = {
      firstName, lastName, phoneNumber,
      city, streetAddress, postalCode, country,
      quantity, size, price, shippingCost, selectedProductId,
      ...(normalizedEmail ? { email: normalizedEmail } : {}),
    };

    let record;
    if (normalizedEmail) {
      record = await AbandonedCart.findOneAndUpdate(
        { email: normalizedEmail, isConverted: false },
        { $set: data },
        { upsert: true, new: true },
      );
    } else {
      record = await AbandonedCart.create(data);
    }

    res.status(200).json({ success: true, id: record!._id });
  }),
);

// Mark cart as converted (called on successful payment)
abandonedCartsRouter.patch(
  '/convert',
  asyncHandler(async (req, res) => {
    const { email } = req.body;
    if (typeof email === 'string' && email.trim()) {
      await AbandonedCart.updateMany(
        { email: email.toLowerCase().trim(), isConverted: false },
        { $set: { isConverted: true } },
      );
    }
    res.status(200).json({ success: true });
  }),
);

// Get all abandoned carts (admin only)
abandonedCartsRouter.get(
  '/',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const { search, dateRange, limit = '20', skip = '0', showConverted } = req.query;

    const query: any = {};

    if (showConverted !== 'true') {
      query.isConverted = false;
    }

    if (search) {
      const searchRegex = new RegExp(search as string, 'i');
      query.$or = [
        { firstName: searchRegex },
        { lastName: searchRegex },
        { email: searchRegex },
      ];
    }

    if (dateRange && dateRange !== 'all') {
      const now = new Date();
      const from = new Date(now);
      if (dateRange === '24h') from.setHours(now.getHours() - 24);
      else if (dateRange === '7d') from.setDate(now.getDate() - 7);
      else if (dateRange === '30d') from.setDate(now.getDate() - 30);
      query.createdAt = { $gte: from };
    }

    const limitNum = parseInt(limit as string, 10);
    const skipNum = parseInt(skip as string, 10);

    const [records, total] = await Promise.all([
      AbandonedCart.find(query).sort({ updatedAt: -1 }).limit(limitNum).skip(skipNum).lean(),
      AbandonedCart.countDocuments(query),
    ]);

    res.status(200).json({ success: true, records, total, limit: limitNum, skip: skipNum });
  }),
);
