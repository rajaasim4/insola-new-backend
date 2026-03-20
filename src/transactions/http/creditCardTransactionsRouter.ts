import { Router } from 'express';
import crypto from 'crypto';
import { asyncHandler } from '../../shared/http/asyncHandler.js';
import { AppError } from '../../shared/errors/AppError.js';
import { tranzilaCreateHandshakeToken } from '../tranzila/tranzilaCreateHandshakeToken.js';
import { createCreditCardTransactionSchema } from '../validation/createCreditCardTransactionSchema.js';
import { createCreditCardTransaction } from '../services/createCreditCardTransaction.js';
import { createHandshakeTokenSchema } from '../validation/createHandshakeTokenSchema.js';

const PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAvaV6oVk3LH/hGkLxDv/r
Cbq0UM5xyWgUs27JvV6Ak9BXMwPiiOf6wv9Wz7toAjCn8AwsGFkxq2F1usNchkDn
OE3xStWtsvFguDwZYhE2QaLxLRZBbosjbpF4PX83VfYdtLXI5q3C8IC8oLFZJATO
t/bsTNXO98SR84Dz7B9fAM+XjIMSBiNyZ3QP2rxcQUfIc3KC4/hciU+fIh9OblPx
UeWP6736FArCbPNnQZl2jtlSCAy21k/ycaettiDQ46G4ZbFWkIZoFOCQO3ZOC6A5
6yAGvl+jGIMGB0bx8mbBNd0bz8SgTqLYHHdAXFB0iO5mMmfePnm9H8mU8vK2HeLR
9QIDAQAB
-----END PUBLIC KEY-----`;

function decryptCardData(encryptedBase64: string): {
  card_number: string;
  cvv: string;
  expire_month: number;
  expire_year: number;
} {
  const privateKeyPem = (process.env.RSA_PRIVATE_KEY ?? '').replace(/\\n/g, '\n');
  if (!privateKeyPem) throw new AppError({ statusCode: 500, code: 'RSA_KEY_MISSING', message: 'RSA private key not configured' });

  const decrypted = crypto.privateDecrypt(
    { key: privateKeyPem, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' },
    Buffer.from(encryptedBase64, 'base64'),
  );
  return JSON.parse(decrypted.toString('utf8'));
}

export const creditCardTransactionsRouter = Router();

function getCookie(req: { headers: { cookie?: string } }, name: string) {
  const raw = req.headers.cookie;
  if (!raw) return undefined;

  const parts = raw.split(';');
  for (const part of parts) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return decodeURIComponent(rest.join('='));
  }
  return undefined;
}

function setCookie(res: any, name: string, value: string) {
  const isProduction = process.env.NODE_ENV === 'production';
  
  res.cookie(name, value, {
    path: '/',
    maxAge: 1000 * 60 * 60 * 24 * 60, // 60 days
    httpOnly: true, 
    secure: true, // Required when sameSite is 'none'
    sameSite: 'none', // Allows cross-site cookies (frontend/backend on different domains)
  });
}

creditCardTransactionsRouter.get(
  '/public-key',
  (_req, res) => {
    res.type('text/plain').send(PUBLIC_KEY);
  },
);

creditCardTransactionsRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    // Decrypt card fields if frontend sent encrypted payload
    let body = req.body;
    if (typeof body.encrypted_card === 'string') {
      const card = decryptCardData(body.encrypted_card);
      const { encrypted_card: _, ...rest } = body;
      body = { ...rest, ...card };
    }

    const parsed = createCreditCardTransactionSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
        message: parsed.error.message,
      });
    }

    const result = await createCreditCardTransaction(parsed.data);

    const tr = result?.tranzila?.transaction_result;
    const token = tr?.token;
    const expMonth = tr?.expiry_month;
    const expYear = tr?.expiry_year;
    if (typeof token === 'string' && token.length > 0) {
      setCookie(res, 'tranzila_token', token);
    }
    // Fallback: use request expiry if Tranzila doesn’t return it
    const reqExpMonth = parsed.data.expire_month;
    const reqExpYear = parsed.data.expire_year;
    const monthToSet = (typeof expMonth === 'number' && Number.isFinite(expMonth)) ? expMonth : reqExpMonth;
    const yearToSet = (typeof expYear === 'number' && Number.isFinite(expYear)) ? expYear : reqExpYear;
    if (typeof monthToSet === 'number' && Number.isFinite(monthToSet)) {
      setCookie(res, 'tranzila_expire_month', String(monthToSet));
    }
    if (typeof yearToSet === 'number' && Number.isFinite(yearToSet)) {
      setCookie(res, 'tranzila_expire_year', String(yearToSet));
    }

    res.status(200).json(result);
  }),
);

creditCardTransactionsRouter.get(
  '/has-saved-card',
  asyncHandler(async (req, res) => {
    const token = getCookie(req, 'tranzila_token');
    const expMonthRaw = getCookie(req, 'tranzila_expire_month');
    const expYearRaw = getCookie(req, 'tranzila_expire_year');

    const hasSavedCard = !!(token && expMonthRaw && expYearRaw);
    
    res.status(200).json({ hasSavedCard });
  }),
);

creditCardTransactionsRouter.post(
  '/pay-with-saved',
  asyncHandler(async (req, res) => {
    const token = getCookie(req, 'tranzila_token');
    const expMonthRaw = getCookie(req, 'tranzila_expire_month');
    const expYearRaw = getCookie(req, 'tranzila_expire_year');

    if (!token || !expMonthRaw || !expYearRaw) {
      throw new AppError({
        statusCode: 400,
        code: 'NO_SAVED_CARD',
        message: 'No saved card found (missing token/expiry cookies)',
      });
    }

    const expire_month = Number(expMonthRaw);
    const expire_year = Number(expYearRaw);
    if (!Number.isFinite(expire_month) || !Number.isFinite(expire_year)) {
      throw new AppError({
        statusCode: 400,
        code: 'INVALID_SAVED_CARD',
        message: 'Saved card expiry is invalid',
      });
    }

    const parsed = createCreditCardTransactionSchema.safeParse({
      ...req.body,
    
      card_number: token,
      expire_month,
      expire_year,
    });

    if (!parsed.success) {
      throw new AppError({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
        message: parsed.error.message,
      });
    }

    const result = await createCreditCardTransaction(parsed.data);
    res.status(200).json(result);
  }),
);

// Used by the frontend-only (Tranzila in-browser) integration:
// backend receives ONLY Tranzila token/expiry and sets httpOnly cookies.
creditCardTransactionsRouter.post(
  '/set-saved-card',
  asyncHandler(async (req, res) => {
    const tranzila_token = req.body?.tranzila_token;
    const expiry_month_raw = req.body?.expiry_month;
    const expiry_year_raw = req.body?.expiry_year;

    if (typeof tranzila_token !== 'string' || tranzila_token.trim().length === 0) {
      throw new AppError({
        statusCode: 400,
        code: 'INVALID_TOKEN',
        message: 'Missing/invalid tranzila_token',
      });
    }

    const expiry_month = Number(expiry_month_raw);
    const expiry_year = Number(expiry_year_raw);

    if (!Number.isFinite(expiry_month) || expiry_month < 1 || expiry_month > 12) {
      throw new AppError({
        statusCode: 400,
        code: 'INVALID_EXPIRY_MONTH',
        message: 'Saved card expiry_month is invalid',
      });
    }

    if (!Number.isFinite(expiry_year) || expiry_year < 2000 || expiry_year > 2100) {
      throw new AppError({
        statusCode: 400,
        code: 'INVALID_EXPIRY_YEAR',
        message: 'Saved card expiry_year is invalid',
      });
    }

    setCookie(res, 'tranzila_token', tranzila_token);
    setCookie(res, 'tranzila_expire_month', String(expiry_month));
    setCookie(res, 'tranzila_expire_year', String(expiry_year));

    res.status(200).json({ ok: true });
  }),
);

// Used by the frontend-only (Tranzila iframe) flow.
// Backend generates a handshake token (thtk) server-side and frontend passes it to iframenew.php.
creditCardTransactionsRouter.post(
  '/create-handshake-token',
  asyncHandler(async (req, res) => {
    const parsed = createHandshakeTokenSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
        message: parsed.error.message,
      });
    }

    const { thtk } = await tranzilaCreateHandshakeToken(parsed.data);
    res.status(200).json({ thtk });
  }),
);
