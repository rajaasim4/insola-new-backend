import { Router } from 'express';
import { asyncHandler } from '../../shared/http/asyncHandler.js';
import { authMiddleware } from '../../admin/middleware/authMiddleware.js';
import { FailedTransaction } from '../models/FailedTransaction.js';

export const failedTransactionsRouter = Router();

// Save a failed transaction (public - called from payment error page)
failedTransactionsRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const {
      firstName, lastName, email, phoneNumber,
      city, streetAddress, postalCode, country,
      quantity, size, price, totalAmount, shippingCost,
      errorMessage,
    } = req.body;

    const record = await FailedTransaction.create({
      firstName, lastName, email, phoneNumber,
      city, streetAddress, postalCode, country,
      quantity, size, price, totalAmount, shippingCost,
      errorMessage,
    });

    res.status(201).json({ success: true, id: record._id });
  }),
);

// Get all failed transactions (admin only)
failedTransactionsRouter.get(
  '/',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const { search, dateRange, limit = '20', skip = '0' } = req.query;

    const query: any = {};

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
      FailedTransaction.find(query).sort({ createdAt: -1 }).limit(limitNum).skip(skipNum).lean(),
      FailedTransaction.countDocuments(query),
    ]);

    res.status(200).json({ success: true, records, total, limit: limitNum, skip: skipNum });
  }),
);
