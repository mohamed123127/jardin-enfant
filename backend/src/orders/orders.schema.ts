import { z } from 'zod';
import { paginationQuerySchema } from '../common/pagination.js';
import { couponCodeSchema } from '../coupons/coupons.schema.js';

/** An Algerian mobile number. +213 and spaces are accepted and turned into 05/06/07XXXXXXXX. */
export const phoneSchema = z
  .string()
  .transform((value) =>
    value.replace(/[\s.-]/g, '').replace(/^(\+213|00213)/, '0'),
  )
  .pipe(z.string().regex(/^0[567]\d{8}$/, 'Enter a valid mobile number'));

const text = (max: number) => z.string().trim().min(1).max(max);

const orderStatusSchema = z.enum([
  'pending',
  'confirmed',
  'shipped',
  'delivered',
  'cancelled',
  'returned',
]);

/** What the browser knows about the visitor, for the Meta Conversions API. */
const trackingSchema = z.strictObject({
  fbp: text(200).optional(),
  fbc: text(500).optional(),
  clientIp: text(100).optional(),
  userAgent: text(500).optional(),
  sourceUrl: text(1000).optional(),
});

/** A cart, to price with the offer discounts. */
export const quoteSchema = z.strictObject({
  items: z
    .array(
      z.strictObject({
        variantId: z.number().int().positive(),
        quantity: z.number().int().positive().max(100),
      }),
    )
    .min(1)
    .max(50),
});

export const createOrderSchema = z
  .strictObject({
    requestId: z.uuid(),
    customerName: text(60),
    phone: phoneSchema,
    wilayaId: z.number().int().min(1).max(69),
    commune: text(100),
    address: text(100).optional(),
    deliveryType: z.enum(['home', 'desk']),
    stopDeskId: text(100).optional(),
    note: text(500).optional(),
    couponCode: couponCodeSchema.optional(),
    tracking: trackingSchema.optional(),
    items: z
      .array(
        z.strictObject({
          variantId: z.number().int().positive(),
          quantity: z.number().int().positive().max(100),
        }),
      )
      .min(1)
      .max(50),
  })
  .refine((order) => order.deliveryType === 'desk' || order.address, {
    message: 'The address is required for home delivery',
    path: ['address'],
  })
  .refine((order) => order.deliveryType === 'home' || order.stopDeskId, {
    message: 'The stop desk is required for stop desk delivery',
    path: ['stopDeskId'],
  });

// The admin fixes an order while it has not left: contact, delivery and items.
// Items replace the whole list; their prices are read again from the database.
export const updateOrderSchema = z
  .strictObject({
    customerName: text(60),
    phone: phoneSchema,
    wilayaId: z.number().int().min(1).max(69),
    commune: text(100),
    address: text(100).nullable(),
    deliveryType: z.enum(['home', 'desk']),
    stopDeskId: text(100),
    note: text(500).nullable(),
    items: z
      .array(
        z.strictObject({
          variantId: z.number().int().positive(),
          quantity: z.number().int().positive().max(100),
        }),
      )
      .min(1)
      .max(50),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Send at least one field');

export const updateOrderStatusSchema = z.strictObject({
  status: orderStatusSchema,
});

export const orderListQuerySchema = paginationQuerySchema.extend({
  status: orderStatusSchema.optional(),
  search: z.string().trim().min(1).max(100).optional(),
});

export const publicIdSchema = z.string().trim().min(1).max(64);

export type CreateOrderDto = z.infer<typeof createOrderSchema>;
export type UpdateOrderDto = z.infer<typeof updateOrderSchema>;
export type UpdateOrderStatusDto = z.infer<typeof updateOrderStatusSchema>;
export type OrderListQuery = z.infer<typeof orderListQuerySchema>;

export type QuoteDto = z.infer<typeof quoteSchema>;
