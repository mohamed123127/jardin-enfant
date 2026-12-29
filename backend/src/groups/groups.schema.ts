import { z } from 'zod';

const name = z.string().trim().min(1).max(100);

export const createGroupSchema = z.object({ nameAr: name, nameFr: name });

export const updateGroupSchema = createGroupSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Send at least one field');

export type CreateGroupDto = z.infer<typeof createGroupSchema>;
export type UpdateGroupDto = z.infer<typeof updateGroupSchema>;
