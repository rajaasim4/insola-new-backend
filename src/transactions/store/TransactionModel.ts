import mongoose, { type InferSchemaType } from 'mongoose';

const transactionSchema = new mongoose.Schema(
  {
    terminalName: { type: String, required: true },
    txnType: { type: String, required: true },
    currencyCode: { type: String },
    request: { type: Object, required: true },
    response: { type: Object, required: true },
    errorCode: { type: Number, required: true },
    message: { type: String, required: true },
    tranzilaTransactionId: { type: Number },
    authNumber: { type: String },
    cardMask: { type: String },
    last4: { type: String },
    amount: { type: Number },
  },
  { timestamps: true },
);

export type TransactionDocument = InferSchemaType<typeof transactionSchema>;

export const TransactionModel =
  mongoose.models.Transaction ?? mongoose.model('Transaction', transactionSchema);
