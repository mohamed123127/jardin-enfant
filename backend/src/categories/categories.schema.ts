import { z } from 'zod';

const name = z.string().trim().min(1).max(100);

export const createCategorySchema = z.object({ nameAr: name, nameFr: name });

export const updateCategorySchema = createCategorySchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Send at least one field');

export type CreateCategoryDto = z.infer<typeof createCategorySchema>;
export type UpdateCategoryDto = z.infer<typeof updateCategorySchema>;
