import { z } from 'zod';

const fee = z.number().int().min(0).max(100_000);

export const updateWilayaSchema = z
  .strictObject({ homeFee: fee, deskFee: fee })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Send at least one field');

export type UpdateWilayaDto = z.infer<typeof updateWilayaSchema>;
