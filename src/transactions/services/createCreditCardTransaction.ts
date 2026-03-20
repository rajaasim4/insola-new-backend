import { AppError } from '../../shared/errors/AppError.js';
import type { CreateCreditCardTransactionInput } from '../validation/createCreditCardTransactionSchema.js';
import { tranzilaCreateCreditCardTransaction } from '../tranzila/tranzilaCreateCreditCardTransaction.js';
import { TransactionModel } from '../store/TransactionModel.js';
import { redactSensitiveRequestFields } from '../utils/redactSensitiveRequestFields.js';

export async function createCreditCardTransaction(input: CreateCreditCardTransactionInput) {
  const tranzilaResponse = await tranzilaCreateCreditCardTransaction(input);

  const terminalName = input.terminal_name ?? process.env.TRANZILA_TERMINAL ?? 'unknown';

  const saved = await TransactionModel.create({
    terminalName,
    txnType: input.txn_type ?? 'debit',
    currencyCode: input.txn_currency_code,
    request: redactSensitiveRequestFields(input),
    response: tranzilaResponse,
    errorCode: tranzilaResponse.error_code,
    message: tranzilaResponse.message,
    tranzilaTransactionId: tranzilaResponse.transaction_result?.transaction_id,
    authNumber: tranzilaResponse.transaction_result?.auth_number,
    cardMask: tranzilaResponse.transaction_result?.card_mask,
    last4: tranzilaResponse.transaction_result?.last_4,
    amount: tranzilaResponse.transaction_result?.amount,
  });

  if (!saved) {
    throw new AppError({ statusCode: 500, code: 'DB_WRITE_FAILED', message: 'Failed to persist transaction' });
  }

  return {
    tranzila: tranzilaResponse,
    stored_transaction_id: saved._id,
  };
}
