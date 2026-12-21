import type { DeliveryType } from '../generated/prisma/client.js';

/** An order that pays this much or more for its clothes, after any coupon, gets the stop desk for free (DZD). */
export const FREE_DELIVERY_FROM = 10_000;

/**
 * The delivery fee of an order that pays `paid` for its clothes. From the free
 * delivery line, the stop desk is free and home delivery costs only what it adds
 * over the stop desk, or half its fee where there is no stop desk price.
 */
export function deliveryFeeFor(
  paid: number,
  mode: DeliveryType,
  { homeFee, deskFee }: { homeFee: number; deskFee: number },
) {
  if (paid < FREE_DELIVERY_FROM) return mode === 'home' ? homeFee : deskFee;
  if (mode === 'desk') return 0;
  return deskFee > 0 ? Math.max(0, homeFee - deskFee) : Math.round(homeFee / 2);
}

/** The most E-com accepts as the cash to collect on one parcel (DZD). */
export const MAX_ORDER_TOTAL = 150_000;
