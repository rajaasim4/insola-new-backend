import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../../shared/errors/AppError.js';
import { createCreditCardTransactionSchema } from '../validation/createCreditCardTransactionSchema.js';
import { createCreditCardTransaction } from '../services/createCreditCardTransaction.js';

export async function createCreditCardTransactionController(
  req: Request,
  res: Response,
  _next: NextFunction,
) {
  const parsed = createCreditCardTransactionSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError({
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: parsed.error.message,
    });
  }

  const result = await createCreditCardTransaction(parsed.data);

  res.status(200).json(result);
}
