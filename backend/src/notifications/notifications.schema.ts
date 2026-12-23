import { z } from 'zod';
import { paginationQuerySchema } from '../common/pagination.js';

export const NOTIFY_EVENT_TYPES = ['store_opening', 'promotion', 'new_collection', 'other'] as const;

const eventFields = z.strictObject({
  type: z.enum(NOTIFY_EVENT_TYPES),
  title: z.string().trim().min(1).max(100),
  subject: z.string().trim().min(1).max(150),
  message: z.string().trim().min(1).max(2000),
  /** ISO time with an offset, like 2026-12-21T16:30:00+01:00. */
  sendAt: z.iso.datetime({ offset: true }).transform((value) => new Date(value)),
  active: z.boolean(),
});

export const createEventSchema = eventFields.partial({ active: true });
export const updateEventSchema = eventFields
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Send at least one field');

export const subscribeSchema = z.strictObject({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .pipe(z.email()),
});

export const unsubscribeSchema = z.strictObject({ token: z.string().trim().min(20).max(100) });

export const signupListQuerySchema = paginationQuerySchema;

export type CreateEventDto = z.infer<typeof createEventSchema>;
export type UpdateEventDto = z.infer<typeof updateEventSchema>;
export type SubscribeDto = z.infer<typeof subscribeSchema>;
export type UnsubscribeDto = z.infer<typeof unsubscribeSchema>;
export type SignupListQuery = z.infer<typeof signupListQuerySchema>;
