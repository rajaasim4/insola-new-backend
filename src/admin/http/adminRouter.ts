import { Router } from 'express';
import { asyncHandler } from '../../shared/http/asyncHandler.js';
import { AppError } from '../../shared/errors/AppError.js';
import { loginSchema } from '../validation/loginSchema.js';
import { loginAdmin, createAdmin } from '../services/authService.js';

export const adminRouter = Router();

// Login endpoint
adminRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);

    if (!parsed.success) {
      throw new AppError({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
        message: parsed.error.message,
      });
    }

    const { email, password } = parsed.data;
    const result = await loginAdmin(email, password);

    // Set token in httpOnly cookie
    res.cookie('admin_token', result.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'none',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    res.status(200).json({
      success: true,
      admin: result.admin,
      token: result.token,
    });
  })
);


// create admin account
adminRouter.post(
  '/create',
  asyncHandler(async (req, res) => {
    if (process.env.NODE_ENV !== 'development') {
      throw new AppError({
        statusCode: 403,
        code: 'FORBIDDEN',
        message: 'Admin creation is only allowed in development environment',
      });
    }
    const { email, password, name } = req.body;

    if (!email || !password || !name) {
      throw new AppError({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
        message: 'Email, password, and name are required',
      });
    }

    const admin = await createAdmin(email, password, name);

    res.status(201).json({
      success: true,
      admin,
    });
  })
);

// Logout endpoint
adminRouter.post(
  '/logout',
  asyncHandler(async (req, res) => {
    res.clearCookie('admin_token');

    res.status(200).json({
      success: true,
      message: 'Logged out successfully',
    });
  })
);

// Verify token endpoint
adminRouter.get(
  '/verify',
  asyncHandler(async (req, res) => {

    const token = req.cookies?.admin_token || req.headers.authorization?.substring(7);

    if (!token) {
      throw new AppError({
        statusCode: 401,
        code: 'NO_TOKEN',
        message: 'No token provided',
      });
    }

    const { verifyToken } = await import('../services/authService.js');
    const decoded = verifyToken(token);

    res.status(200).json({
      success: true,
      admin: {
        email: decoded.email,
        adminId: decoded.adminId,
      },
    });
  })
);

// Delete admin endpoint
adminRouter.delete(
  '/delete/:email',
  asyncHandler(async (req, res) => {
    if (process.env.NODE_ENV !== 'development') {
      throw new AppError({
        statusCode: 403,
        code: 'FORBIDDEN',
        message: 'Admin creation is only allowed in development environment',
      });
    }
    const { email } = req.params;

    if (!email) {
      throw new AppError({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
        message: 'Email is required',
      });
    }

    const { Admin } = await import('../models/Admin.js');
    const result = await Admin.deleteOne({ email: email.toLowerCase() });

    if (result.deletedCount === 0) {
      throw new AppError({
        statusCode: 404,
        code: 'ADMIN_NOT_FOUND',
        message: 'Admin not found',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Admin deleted successfully',
    });
  })
);
