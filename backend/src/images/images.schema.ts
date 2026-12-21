import { z } from 'zod';

const id = z.number().int().positive();

export const createImageSchema = z.strictObject({
  path: z.string().min(1),
  colorId: id.nullable().optional(),
  isMain: z.boolean().default(false),
});

export const updateImageSchema = z
  .strictObject({
    colorId: id.nullable(),
    isMain: z.boolean(),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Send at least one field');

export const reorderImagesSchema = z.strictObject({
  imageIds: z.array(id),
});

export type ReorderImagesDto = z.infer<typeof reorderImagesSchema>;
export type CreateImageDto = z.infer<typeof createImageSchema>;
export type UpdateImageDto = z.infer<typeof updateImageSchema>;
