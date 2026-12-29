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
  chestWidth: length,
});

export const measurementsSchema = z
  .array(sizeMeasureSchema)
  .max(100)
  .refine(
    (list) => new Set(list.map((m) => m.sizeId)).size === list.length,
    'A size can only be listed once',
  );

/** One suggestion on a product page: another product, a text, and an optional discount on it. */
export const offerSchema = z
  .strictObject({
    linkedProductId: z.number().int().positive(),
    textFr: text.max(200),
    textAr: text.max(200),
    discountType: z.enum(['percent', 'amount']).nullable().optional(),
    discountValue: z.number().int().positive().nullable().optional(),
  })
  .superRefine((o, ctx) => {
    if (o.discountType == null) {
      if (o.discountValue != null) {
        ctx.addIssue({ code: 'custom', path: ['discountType'], message: 'Choose percent or amount' });
      }
      return;
    }
    if (o.discountValue == null) {
      ctx.addIssue({ code: 'custom', path: ['discountValue'], message: 'Enter the discount' });
    } else if (o.discountType === 'percent' && o.discountValue > 99) {
      ctx.addIssue({ code: 'custom', path: ['discountValue'], message: 'A percent is from 1 to 99' });
    }
  });

export const offersSchema = z.array(offerSchema).max(20);

const productFields = z.strictObject({
  name: text.max(200),
  // Optional: a missing or blank description is stored as an empty string.
  description: z.string().trim(),
  measurements: measurementsSchema,
  categoryIds: z.array(z.number().int().positive()).max(50),
  groupIds: z.array(z.number().int().positive()).max(50),
  offers: offersSchema,
  purchasePrice: price,
  sellingPrice: price,
  oldPrice: price.nullable(),
  gender: genderSchema,
  isVisible: z.boolean(),
});

export const createProductSchema = productFields
  .partial({ description: true, oldPrice: true, isVisible: true, measurements: true, categoryIds: true, groupIds: true, offers: true })
  .refine(oldPriceIsHigher, {
    message: OLD_PRICE_MESSAGE,
    path: ['oldPrice'],
  });

export const updateProductSchema = productFields
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Send at least one field');

export type OfferDto = z.infer<typeof offerSchema>;
export type SizeMeasureDto = z.infer<typeof sizeMeasureSchema>;
export type CreateProductDto = z.infer<typeof createProductSchema>;
export type UpdateProductDto = z.infer<typeof updateProductSchema>;

/** The place of a product in the store, 1 = first. */
export const moveProductSchema = z.object({
  position: z.number().int().min(1).max(100000),
});
export type MoveProductDto = z.infer<typeof moveProductSchema>;
