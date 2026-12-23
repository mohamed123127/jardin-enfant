import { z } from 'zod';

const price = z.number().int().min(0);
const text = z.string().trim().min(1);

export const genderSchema = z.enum(['boy', 'girl', 'unisex']);

export const oldPriceIsHigher = (value: {
  sellingPrice?: number;
  oldPrice?: number | null;
}) =>
  value.oldPrice == null ||
  value.sellingPrice == null ||
  value.oldPrice > value.sellingPrice;

export const OLD_PRICE_MESSAGE = 'oldPrice must be higher than sellingPrice';

/** Up to one decimal, like 12.5. */
const length = z
  .number()
  .min(0.1)
  .max(300)
  .refine((v) => Math.round(v * 10) / 10 === v, 'At most one decimal')
  .nullable()
  .optional();

/** Measurements in cm of one size. A value left out or null is not filled. */
export const sizeMeasureSchema = z.strictObject({
  sizeId: z.number().int().positive(),
  shirtLength: length,
  sleeveLength: length,
  pantsLength: length,
});

export const measurementsSchema = z
  .array(sizeMeasureSchema)
  .max(100)
  .refine(
    (list) => new Set(list.map((m) => m.sizeId)).size === list.length,
    'A size can only be listed once',
  );

const productFields = z.strictObject({
  name: text.max(200),
  // Optional: a missing or blank description is stored as an empty string.
  description: z.string().trim(),
  measurements: measurementsSchema,
  categoryIds: z.array(z.number().int().positive()).max(50),
  purchasePrice: price,
  sellingPrice: price,
  oldPrice: price.nullable(),
  gender: genderSchema,
  isVisible: z.boolean(),
});

export const createProductSchema = productFields
  .partial({ description: true, oldPrice: true, isVisible: true, measurements: true, categoryIds: true })
  .refine(oldPriceIsHigher, {
    message: OLD_PRICE_MESSAGE,
    path: ['oldPrice'],
  });

export const updateProductSchema = productFields
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Send at least one field');

export type SizeMeasureDto = z.infer<typeof sizeMeasureSchema>;
export type CreateProductDto = z.infer<typeof createProductSchema>;
export type UpdateProductDto = z.infer<typeof updateProductSchema>;
