import express from 'express';
import cookieParser from 'cookie-parser';
import { creditCardTransactionsRouter } from '../../transactions/http/creditCardTransactionsRouter.js';
import { ordersRouter } from '../../orders/http/ordersRouter.js';
import { adminRouter } from '../../admin/http/adminRouter.js';
import { failedTransactionsRouter } from '../../failed-transactions/http/failedTransactionsRouter.js';
import { abandonedCartsRouter } from '../../abandoned-carts/http/abandonedCartsRouter.js';
import { corsMiddleware } from './corsMiddleware.js';
import { errorMiddleware } from './errorMiddleware.js';

export function createServer() {
  const app = express();

  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(corsMiddleware);

  app.get('/health', (_req: express.Request, res: express.Response) => {
    res.json({ ok: true });
  });

  app.use('/api/transactions/credit-card', creditCardTransactionsRouter);
  app.use('/api/orders', ordersRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/failed-transactions', failedTransactionsRouter);
  app.use('/api/abandoned-carts', abandonedCartsRouter);

  app.use(errorMiddleware);

  return app;
}
