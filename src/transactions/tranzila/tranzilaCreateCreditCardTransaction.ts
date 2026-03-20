import crypto from 'crypto';
import { AppError } from '../../shared/errors/AppError.js';
import type { CreateCreditCardTransactionInput } from '../validation/createCreditCardTransactionSchema.js';

const TRANZILA_URL = 'https://api.tranzila.com/v1/transaction/credit_card/create';

function omitNil<T extends Record<string, any>>(obj: T) {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    out[k] = v;
  }
  return out;
}

function sanitizeClient(client: CreateCreditCardTransactionInput['client']) {
  if (!client) return undefined;

  const cleaned = omitNil({
    external_id: client.external_id,
    name: client.name,
    contact_person: client.contact_person,
    id: client.id,
    email: client.email,
    phone_country_code: client.phone_country_code,
    phone_area_code: client.phone_area_code,
    phone_number: client.phone_number,
    address_line_1: client.address_line_1,
    address_line_2: client.address_line_2,
    city: client.city,
    country_code: client.country_code,
    zip: client.zip,
  });

  return Object.keys(cleaned).length ? cleaned : undefined;
}

function sanitizeItems(items: CreateCreditCardTransactionInput['items']) {
  return items.map((i) =>
    omitNil({
      code: i.code,
      name: i.name,
      type: i.type,
      units_number: i.units_number,
      unit_type: i.unit_type,
      price_type: i.price_type,
      unit_price: i.unit_price,
      currency_code: i.currency_code,
      discount_type: i.discount_type,
      to_txn_currency_exchange_rate: i.to_txn_currency_exchange_rate,
      discount: i.discount,
      vat_percent: i.vat_percent,
      attributes: i.attributes,
    }),
  );
}

function sanitizeUserDefinedFields(fields: CreateCreditCardTransactionInput['user_defined_fields']) {
  if (!fields) return undefined;
  const cleaned = fields
    .map((f) => omitNil({ name: f.name, value: f.value }))
    .filter((f) => typeof f.name === 'string' && typeof f.value === 'string');
  return cleaned.length ? cleaned : undefined;
}

function sanitizeRequest(input: CreateCreditCardTransactionInput) {
  return omitNil({
    terminal_name: input.terminal_name,
    txn_type: input.txn_type,
    expire_month: input.expire_month,
    expire_year: input.expire_year,
    cvv: input.cvv,
    card_holder_id: input.card_holder_id,
    card_number: input.card_number,
    payment_plan: input.payment_plan,
    installments_number: input.installments_number,
    first_installment_amount: input.first_installment_amount,
    other_installments_amount: input.other_installments_amount,
    reference_txn_id: input.reference_txn_id,
    authorization_number: input.authorization_number,
    verify_mode: input.verify_mode,
    client: sanitizeClient(input.client),
    items: sanitizeItems(input.items),
    user_defined_fields: sanitizeUserDefinedFields(input.user_defined_fields),
    remarks: input.remarks,
    response_language: input.response_language,
    created_by_user: input.created_by_user,
    created_by_system: input.created_by_system,
  });
}

function randomNonce() {
  // Matches the reference `tranzila` npm client:
  // nonce = crypto.randomBytes(40).toString('hex')  => 80 hex chars
  return crypto.randomBytes(40).toString('hex');
}

function computeAccessToken(args: {
  secret: string;
  requestTime: string;
  nonce: string;
  appKey: string;
}) {
  // Tranzila REST auth (from docs wording):
  // "hash_hmac using 'sha256' on application key with secret + request-time + nonce"
  // => HMAC(key = application key, message = secret + requestTime + nonce)
  const message = `${args.secret}${args.requestTime}${args.nonce}`;
  return crypto.createHmac('sha256', args.appKey).update(message).digest('hex');
}

export type TranzilaCreateResponse = {
  error_code: number;
  message: string;
  transaction_result?: {
    processor_response_code?: string;
    transaction_id?: number;
    Responsecvv?: string;
    Responseid?: string;
    auth_number?: string;
    card_type?: number;
    card_type_name?: string;
    currency_code?: string;
    expiry_month?: number;
    expiry_year?: number;
    payment_plan?: number;
    token?: string;
    last_4?: string;
    card_mask?: string;
    card_locality?: string;
    amount?: number;
    txn_type?: string;
    tranmode?: string;
  };
  original_request?: unknown;
};

export async function tranzilaCreateCreditCardTransaction(
  input: CreateCreditCardTransactionInput,
): Promise<TranzilaCreateResponse> {
  const appKeyEnv = process.env.TRANZILA_API_APP_KEY;
  const secretEnv = process.env.TRANZILA_API_SECRET;
  const defaultTerminal = process.env.TRANZILA_TERMINAL;

  if (!appKeyEnv || !secretEnv) {
    throw new AppError({
      statusCode: 500,
      code: 'TRANZILA_ENV_MISSING',
      message: 'Missing TRANZILA_API_APP_KEY or TRANZILA_API_SECRET env vars',
    });
  }

  const appKey: string = appKeyEnv.trim();
  const secret: string = secretEnv.trim();

  if (!input.terminal_name && !defaultTerminal) {
    throw new AppError({
      statusCode: 400,
      code: 'TERMINAL_NAME_MISSING',
      message: 'Missing terminal_name (provide in body or set TRANZILA_TERMINAL env var)',
    });
  }

  // Docs: Unix format counting milliseconds from epoch.
  const requestTime = String(Date.now());
  const nonce = randomNonce();

  const requestBody = sanitizeRequest({
    ...input,
    terminal_name: input.terminal_name || defaultTerminal,
  });

  const accessToken = computeAccessToken({ secret, requestTime, nonce, appKey });
  // Note: access token is sent in headers.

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
    body: JSON.stringify(requestBody),
  });

  let json: TranzilaCreateResponse | undefined;
  try {
    json = (await response.json()) as TranzilaCreateResponse;
  } catch {
    json = undefined;
  }

  if (!response.ok) {
    const isAuthError = response.status === 401 || response.status === 403;
    throw new AppError({
      statusCode: response.status,
      code: isAuthError ? 'TRANZILA_AUTH_ERROR' : 'TRANZILA_HTTP_ERROR',
      message: json?.message ?? 'Tranzila request failed',
    });
  }

  if (!json) {
    throw new AppError({
      statusCode: 502,
      code: 'TRANZILA_EMPTY_RESPONSE',
      message: 'Tranzila returned an empty or invalid response body',
    });
  }

  return json;
}
