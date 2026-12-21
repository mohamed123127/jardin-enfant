import { z } from 'zod';
import { dayRangeQuerySchema, daySchema } from '../common/dates.js';
import { paginationQuerySchema } from '../common/pagination.js';

const transactionFields = z.strictObject({
  type: z.enum(['income', 'expense']),
  category: z.string().trim().min(1).max(60),
  amount: z.number().int().positive().max(1_000_000_000),
  note: z.string().trim().min(1).max(300).nullable(),
  date: daySchema,
});

export const createTransactionSchema = transactionFields.partial({ note: true });

export const updateTransactionSchema = transactionFields
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Send at least one field');

export const transactionListQuerySchema = paginationQuerySchema
  .extend({
    type: z.enum(['income', 'expense']).optional(),
    from: daySchema.optional(),
    to: daySchema.optional(),
  })
  .refine((value) => !value.from || !value.to || value.from <= value.to, {
    message: '"from" must not be after "to"',
    path: ['from'],
  });

export const salesQuerySchema = paginationQuerySchema.extend({
  from: daySchema.optional(),
  to: daySchema.optional(),
});
export type SalesQuery = z.infer<typeof salesQuerySchema>;

export { dayRangeQuerySchema as summaryQuerySchema };

export type CreateTransactionDto = z.infer<typeof createTransactionSchema>;
export type UpdateTransactionDto = z.infer<typeof updateTransactionSchema>;
export type TransactionListQuery = z.infer<typeof transactionListQuerySchema>;
