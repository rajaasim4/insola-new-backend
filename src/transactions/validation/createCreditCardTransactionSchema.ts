import { z } from 'zod';

const itemSchema = z.object({
  code: z.string().optional(),
  name: z.string().min(1),
  type: z.string().optional(),
  units_number: z.number().int().positive(),
  unit_type: z.number().int().optional(),
  price_type: z.string().optional(),
  unit_price: z.number().positive(),
  currency_code: z.string().optional(),
  discount_type: z.string().optional(),
  to_txn_currency_exchange_rate: z.number().optional(),
  discount: z.number().optional(),
  vat_percent: z.number().optional(),
  attributes: z.array(z.any()).optional(),
});

const userDefinedFieldSchema = z.object({
  name: z.string().min(1),
  value: z.string().min(1),
});

const clientSchema = z
  .object({
    external_id: z.string().optional().nullable(),
    name: z.string().optional().nullable(),
    contact_person: z.string().optional().nullable(),
    id: z.string().optional().nullable(),
    email: z.string().optional().nullable(),
    phone_country_code: z.string().optional().nullable(),
    phone_area_code: z.string().optional().nullable(),
    phone_number: z.string().optional().nullable(),
    address_line_1: z.string().optional().nullable(),
    address_line_2: z.string().optional().nullable(),
    city: z.string().optional().nullable(),
    country_code: z.string().optional().nullable(),
    zip: z.string().optional().nullable(),
  })
  .optional();

export const createCreditCardTransactionSchema = z.object({
  terminal_name: z.string().min(1).optional(),
  txn_currency_code: z.string().optional(),
  txn_type: z
    .enum(['debit', 'credit', 'verify', 'force', 'cancel', 'reversal', 'sto'])
    .optional(),
  expire_month: z.number().int().min(1).max(12),
  expire_year: z.number().int().min(2000).max(2100),
  cvv: z.string().min(3).max(4).optional().nullable(),
  card_holder_id: z.string().length(9).optional(),
  card_number: z.string().min(8).max(19),
  payment_plan: z.number().int().optional(),
  installments_number: z.number().int().min(1).max(36).optional(),
  first_installment_amount: z.number().optional().nullable(),
  other_installments_amount: z.number().optional(),
  reference_txn_id: z.number().int().optional(),
  authorization_number: z.string().optional(),
  verify_mode: z.number().int().optional(),
  client: clientSchema,
  items: z.array(itemSchema).min(1),
  user_defined_fields: z.array(userDefinedFieldSchema).optional(),
  remarks: z.string().optional().nullable(),
  response_language: z.enum(['english', 'hebrew']).optional(),
  created_by_user: z.string().optional().nullable(),
  created_by_system: z.string().optional().nullable(),
});

export type CreateCreditCardTransactionInput = z.infer<typeof createCreditCardTransactionSchema>;
