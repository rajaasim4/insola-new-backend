import type { CreateCreditCardTransactionInput } from '../validation/createCreditCardTransactionSchema.js';

export function redactSensitiveRequestFields(input: CreateCreditCardTransactionInput) {
  const cloned: any = JSON.parse(JSON.stringify(input));

  if (cloned.cvv) cloned.cvv = 'REDACTED';

  if (typeof cloned.card_number === 'string') {
    const last4 = cloned.card_number.slice(-4);
    cloned.card_number = `XXXX-XXXX-XXXX-${last4}`;
  }

  // Expiry is also card meta; remove it to ensure we never store customer card info.
  if (cloned.expire_month !== undefined) delete cloned.expire_month;
  if (cloned.expire_year !== undefined) delete cloned.expire_year;

  return cloned;
}
