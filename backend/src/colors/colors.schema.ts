import { z } from 'zod';

const name = z.string().trim().min(1).max(100);

export const hexSchema = z
  .string()
  .regex(/^#[0-9A-Fa-f]{6}$/, 'Must be a hex color like #FF8800')
  .transform((hex) => hex.toUpperCase());

export const COLOR_FAMILIES = [
  'black',
  'white',
  'gray',
  'red',
  'pink',
  'orange',
  'yellow',
  'green',
  'blue',
  'purple',
  'brown',
  'beige',
] as const;

export const createColorSchema = z.object({
  family: z.enum(COLOR_FAMILIES),
  nameAr: name,
  nameFr: name,
  hex: hexSchema,
});

export const updateColorSchema = createColorSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Send at least one field');

export type CreateColorDto = z.infer<typeof createColorSchema>;
export type UpdateColorDto = z.infer<typeof updateColorSchema>;
