import { z } from 'zod';

export const checkStockSchema = z.strictObject({
  items: z
    .array(
      z.strictObject({
        variantId: z.number().int().positive(),
        quantity: z.number().int().positive(),
      }),
    )
    .min(1)
    .max(50),
});

export type CheckStockDto = z.infer<typeof checkStockSchema>;
