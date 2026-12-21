import { z } from 'zod';

export const sizeUnitSchema = z.enum(['months', 'years']);

const sizeFields = z.object({
  name: z.number().int().positive(),
  maxName: z.number().int().positive().optional(),
  unitName: sizeUnitSchema,
  order: z.number().int(),
});

const MAX_BELOW_NAME = 'maxName must be greater than or equal to name';

/** maxName is the top of the age range. It defaults to name (a single age). */
export const createSizeSchema = sizeFields
  .refine((v) => v.maxName === undefined || v.maxName >= v.name, {
    message: MAX_BELOW_NAME,
    path: ['maxName'],
  })
  .transform((v) => ({ ...v, maxName: v.maxName ?? v.name }));

// The service checks maxName >= name against the stored row when only one is sent.
export const updateSizeSchema = sizeFields
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Send at least one field')
  .refine(
    (v) => v.name === undefined || v.maxName === undefined || v.maxName >= v.name,
    { message: MAX_BELOW_NAME, path: ['maxName'] },
  );

export type CreateSizeDto = z.output<typeof createSizeSchema>;
export type UpdateSizeDto = z.output<typeof updateSizeSchema>;
