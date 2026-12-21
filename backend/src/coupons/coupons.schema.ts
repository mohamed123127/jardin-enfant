import { z } from 'zod';
import { daySchema, today } from '../common/dates.js';
import { paginationQuerySchema } from '../common/pagination.js';

/** A code as typed by a person. Any other text is just a code that matches nothing. */
export const couponCodeSchema = z.string().trim().toUpperCase().min(1).max(20);

export const checkCouponSchema = z.strictObject({ code: couponCodeSchema });

export const createCouponSchema = z.strictObject({
  value: z.number().int().positive().max(150_000),
  /** The last day it works. Left out: one year from now. */
  expiresOn: daySchema
    .refine((day) => day >= today(), 'The expiry date is in the past')
    .optional(),
});

export const updateCouponSchema = z.strictObject({ enabled: z.boolean() });

export const couponListQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().toUpperCase().min(1).max(20).optional(),
});

export type CheckCouponDto = z.infer<typeof checkCouponSchema>;
export type CreateCouponDto = z.infer<typeof createCouponSchema>;
export type UpdateCouponDto = z.infer<typeof updateCouponSchema>;
export type CouponListQuery = z.infer<typeof couponListQuerySchema>;
