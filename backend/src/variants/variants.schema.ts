import { z } from 'zod';

const id = z.number().int().positive();

export const createVariantSchema = z.strictObject({
  sizeId: id,
  colorId: id,
  stock: z.number().int().min(0),
});

// Stock is the only field of a variant that can change. A different size or
// color is a different variant (and a different barcode), so it is created instead.
export const updateVariantSchema = z.strictObject({
  stock: z.number().int().min(0),
});

export type CreateVariantDto = z.infer<typeof createVariantSchema>;
export type UpdateVariantDto = z.infer<typeof updateVariantSchema>;
