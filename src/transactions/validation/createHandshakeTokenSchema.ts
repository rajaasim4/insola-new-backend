import { z } from 'zod';

export const createHandshakeTokenSchema = z.object({
  terminal_name: z.string().min(1),
  sum: z.number().finite().positive(),
});

export type CreateHandshakeTokenInput = z.infer<typeof createHandshakeTokenSchema>;

