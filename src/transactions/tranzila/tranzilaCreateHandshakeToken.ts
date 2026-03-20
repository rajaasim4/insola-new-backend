import crypto from 'crypto';
import { AppError } from '../../shared/errors/AppError.js';
import type { CreateHandshakeTokenInput } from '../validation/createHandshakeTokenSchema.js';

// Docs for iFrame integration:
// - Server calls POST /v2/handshake/create with terminal_name and sum
// - Tranzila returns thtk, then server passes thtk as a parameter to iframenew.php
const TRANZILA_URL = 'https://api.tranzila.com/v2/handshake/create';
const TRANZILA_V1_URL = 'https://api.tranzila.com/v1/handshake/create';

function randomNonce() {
  // Docs: "A 40 bytes NONCE – unique random string generated with any random bytes function"
  // We generate 40 bytes and hex-encode them as a string.
  return crypto.randomBytes(40).toString('hex');
}

function computeAccessToken(args: {
  appKey: string;
  secret: string;
  requestTime: string;
  nonce: string;
}) {
  // Docs: hash_hmac using 'sha256' on application key with secret + request-time + nonce
  // => HMAC(key = application key, message = secret + requestTime + nonce)
  const message = `${args.secret}${args.requestTime}${args.nonce}`;
  return crypto.createHmac('sha256', args.appKey).update(message).digest('hex');
}

export async function tranzilaCreateHandshakeToken(input: CreateHandshakeTokenInput) {
  const appKeyEnv = process.env.TRANZILA_API_APP_KEY;
  const secretEnv = process.env.TRANZILA_API_SECRET;
  const tranzilaPWEnv = process.env.TRANZILA_PW;

  // 1) Primary path: docs-exact v2 handshake API
  if (appKeyEnv && secretEnv) {
    const appKey = appKeyEnv.trim();
    const secret = secretEnv.trim();
    const requestTime = String(Date.now());
    const nonce = randomNonce();
    const accessToken = computeAccessToken({ appKey, secret, requestTime, nonce });

    const response = await fetch(TRANZILA_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-tranzila-api-app-key': appKey,
        'X-tranzila-api-nonce': nonce,
        'X-tranzila-api-request-time': requestTime,
        'X-tranzila-api-access-token': accessToken,
      },
      body: JSON.stringify({
        terminal_name: input.terminal_name,
        sum: input.sum,
      }),
    });

    const json: any = await response.json().catch(() => undefined);

    if (response.ok && json && typeof json.error_code === 'number' && json.error_code === 0 && typeof json?.thtk === 'string') {
      return { thtk: json.thtk };
    }

    // If v2 failed for auth reasons and TRANZILA_PW is present, try v1 fallback.
    const isAuthError = response.status === 401 || response.status === 403;
    if (!isAuthError || !tranzilaPWEnv) {
      throw new AppError({
        statusCode: response.status || 502,
        code: isAuthError ? 'TRANZILA_AUTH_ERROR' : 'TRANZILA_HANDSHAKE_ERROR',
        message: json?.message ?? 'Tranzila v2 handshake failed',
      });
    }
  }

  // 2) Fallback path: v1 handshake using TranzilaPW (for accounts not yet working on v2 auth)
  if (!tranzilaPWEnv) {
    throw new AppError({
      statusCode: 500,
      code: 'TRANZILA_ENV_MISSING',
      message: 'Missing handshake credentials: provide TRANZILA_API_APP_KEY/TRANZILA_API_SECRET (v2) or TRANZILA_PW (v1 fallback)',
    });
  }

  const url = new URL(TRANZILA_V1_URL);
  url.searchParams.set('supplier', input.terminal_name);
  url.searchParams.set('TranzilaPW', tranzilaPWEnv.trim());
  url.searchParams.set('sum', String(input.sum));

  const response = await fetch(url.toString(), { method: 'GET' });
  const text = await response.text();
  if (!response.ok) {
    throw new AppError({
      statusCode: response.status,
      code: 'TRANZILA_HANDSHAKE_HTTP_ERROR',
      message: `Tranzila v1 handshake failed: ${text}`,
    });
  }

  const match = text.match(/thtk\s*=\s*([^\s&]+)/i);
  const thtk = match?.[1];
  if (!thtk) {
    throw new AppError({
      statusCode: 502,
      code: 'TRANZILA_HANDSHAKE_MISSING_THK',
      message: `Tranzila v1 handshake did not return thtk: ${text}`,
    });
  }
  return { thtk };
}

