import { z } from 'zod';

export const currencySchema = z.enum(['DA', 'USD', 'EUR', 'RMB']);
export const priceModeSchema = z.enum(['manual', 'percentage', 'multiplier', 'formula']);

const rate = z.number().positive().max(100_000);
const fee = z.number().int().min(0).max(100_000_000);

const settingFields = z.strictObject({
  couponsEarning: z.boolean(),
  rateUsd: rate,
  rateEur: rate,
  rateRmb: rate,
  defaultShipping: fee,
  defaultOtherFees: fee,
  defaultCurrency: currencySchema,
  defaultMode: priceModeSchema,
  defaultMargin: z.number().min(0).max(10_000),
  defaultMultiplier: z.number().positive().max(1_000),
  defaultFormula: z.string().trim().max(500),
});

export const updateSettingsSchema = settingFields
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Send at least one field');

export type UpdateSettingsDto = z.infer<typeof updateSettingsSchema>;
