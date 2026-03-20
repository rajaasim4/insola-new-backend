import { Router } from 'express';
import { asyncHandler } from '../../shared/http/asyncHandler.js';
import { AppError } from '../../shared/errors/AppError.js';
import { createOrderSchema } from '../validation/createOrderSchema.js';
import { createOrder } from '../services/createOrder.js';
import { Order } from '../models/Order.js';
import { authMiddleware } from '../../admin/middleware/authMiddleware.js';
import { getOrderStats } from '../services/getOrderStats.js';

export const ordersRouter = Router();

// Create new order
ordersRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const parsed = createOrderSchema.safeParse(req.body);
    
    if (!parsed.success) {
      throw new AppError({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
        message: parsed.error.message,
      });
    }

    const order = await createOrder(parsed.data);

    res.status(201).json({
      success: true,
      order: {
        id: order._id,
        transactionId: order.transactionId,
        paymentStatus: order.paymentStatus,
        orderSource: order.orderSource,
        totalAmount: order.totalAmount,
        createdAt: order.createdAt,
      },
    });
  })
);

// Get order statistics (Admin)
ordersRouter.get(
  '/stats',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const stats = await getOrderStats();
    
    res.status(200).json({
      success: true,
      stats,
    });
  })
);

// Get grouped orders (main orders with upsells/downsells) - Admin
ordersRouter.get(
  '/grouped',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const {
      paymentStatus,
      email,
      search,
      dateRange,
      limit = '20',
      skip = '0',
    } = req.query;

    const query: any = {
      orderSource: 'main_checkout',
    };

    if (paymentStatus) {
      query.paymentStatus = paymentStatus;
    }

    if (email) {
      query.email = (email as string).toLowerCase();
    }

    if (search) {
      const searchRegex = new RegExp(search as string, 'i');
      query.$or = [
        { firstName: searchRegex },
        { lastName: searchRegex },
        { email: searchRegex },
        { transactionId: searchRegex },
      ];
    }

    if (dateRange && dateRange !== 'all') {
      const now = new Date();
      const from = new Date(now);

      if (dateRange === '24h') {
        from.setHours(now.getHours() - 24);
      } else if (dateRange === '7d') {
        from.setDate(now.getDate() - 7);
      } else if (dateRange === '30d') {
        from.setDate(now.getDate() - 30);
      }

      if (dateRange === '24h' || dateRange === '7d' || dateRange === '30d') {
        query.createdAt = { $gte: from };
      }
    }

    const limitNum = parseInt(limit as string, 10);
    const skipNum = parseInt(skip as string, 10);

    const mainOrders = await Order.find(query)
      .sort({ createdAt: -1 })
      .limit(limitNum)
      .skip(skipNum)
      .lean();

    const groupedOrders = await Promise.all(
      mainOrders.map(async (mainOrder) => {
        const relatedOrders = await Order.find({
          $or: [
            { originalOrderId: mainOrder._id.toString() },
            { originalOrderId: mainOrder.transactionId },
          ],
        })
          .sort({ createdAt: 1 })
          .lean();

        const totalAmount = mainOrder.totalAmount + relatedOrders.reduce((sum, order) => sum + order.totalAmount, 0);
        const totalQuantity = mainOrder.quantity + relatedOrders.reduce((sum, order) => sum + order.quantity, 0);

        return {
          ...mainOrder,
          relatedOrders,
          consolidatedTotalAmount: totalAmount,
          consolidatedTotalQuantity: totalQuantity,
        };
      })
    );

    const total = await Order.countDocuments(query);

    res.status(200).json({
      success: true,
      orders: groupedOrders,
      total,
      limit: limitNum,
      skip: skipNum,
      hasMore: skipNum + groupedOrders.length < total,
    });
  })
);

// Get all orders with filters and pagination (Admin)
ordersRouter.get(
  '/',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const {
      paymentStatus,
      orderSource,
      email,
      search,
      limit = '20',
      skip = '0',
    } = req.query;

    const query: any = {};

    if (paymentStatus) {
      query.paymentStatus = paymentStatus;
    }

    if (orderSource) {
      query.orderSource = orderSource;
    }

    if (email) {
      query.email = (email as string).toLowerCase();
    }

    // Search across multiple fields
    if (search) {
      const searchRegex = new RegExp(search as string, 'i');
      query.$or = [
        { firstName: searchRegex },
        { lastName: searchRegex },
        { email: searchRegex },
        { transactionId: searchRegex },
      ];
    }

    const limitNum = parseInt(limit as string, 10);
    const skipNum = parseInt(skip as string, 10);

    const orders = await Order.find(query)
      .sort({ createdAt: -1 })
      .limit(limitNum)
      .skip(skipNum)
      .lean();

    const total = await Order.countDocuments(query);

    res.status(200).json({
      success: true,
      orders,
      total,
      limit: limitNum,
      skip: skipNum,
      hasMore: skipNum + orders.length < total,
    });
  })
);

// Get order by ID
ordersRouter.get(
  '/:id',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const order = await Order.findById(id).lean();

    if (!order) {
      throw new AppError({
        statusCode: 404,
        code: 'ORDER_NOT_FOUND',
        message: 'Order not found',
      });
    }

    res.status(200).json({
      success: true,
      order,
    });
  })
);
