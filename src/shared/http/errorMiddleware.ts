import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/AppError.js';

export function errorMiddleware(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ error: err.code, message: err.message });
    return;
  }

  // eslint-disable-next-line no-console
  console.error(err);

  res.status(500).json({ error: 'INTERNAL_SERVER_ERROR', message: 'Unexpected error' });
}
