import { z } from 'zod';

const name = z.string().trim().min(1).max(100);
const email = z.string().trim().toLowerCase().pipe(z.email());
const password = z.string().min(8, 'At least 8 characters').max(200);

export const createAdminSchema = z.strictObject({ name, email, password });

export const updateAdminSchema = createAdminSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Send at least one field');

export type CreateAdminDto = z.infer<typeof createAdminSchema>;
export type UpdateAdminDto = z.infer<typeof updateAdminSchema>;
