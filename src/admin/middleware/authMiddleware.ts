import { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../services/authService.js';
import { AppError } from '../../shared/errors/AppError.js';

export interface AuthRequest extends Request {
  admin?: {
    adminId: string;
    email: string;
  };
}

export function authMiddleware(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    // Get token from Authorization header or cookie
    const authHeader = req.headers.authorization;
    const cookieToken = req.cookies?.admin_token;
    
    const token = authHeader?.startsWith('Bearer ') 
      ? authHeader.substring(7) 
      : cookieToken;

    if (!token) {
      throw new AppError({
        statusCode: 401,
        code: 'NO_TOKEN',
        message: 'Authentication required',
      });
    }

    // Verify token
    const decoded = verifyToken(token);
    req.admin = decoded;
    
    next();
  } catch (error) {
    if (error instanceof AppError) {
      next(error);
    } else {
      next(new AppError({
        statusCode: 401,
        code: 'AUTH_ERROR',
        message: 'Authentication failed',
      }));
    }
  }
}
