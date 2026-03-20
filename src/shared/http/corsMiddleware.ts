import cors from 'cors';

const isProduction = process.env.NODE_ENV === 'production';

const allowedOrigins = (process.env.CORS_ALLOWED_ORIGINS ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

export const corsMiddleware = cors({
  origin: isProduction 
    ? (allowedOrigins.length > 0 ? allowedOrigins : false) 
    : true, 
  credentials: true, 
});
