import type { DeliveryType } from '../generated/prisma/client.js';

/** An order that pays this much or more for its clothes, after any coupon, gets free delivery (DZD). */
export const FREE_DELIVERY_FROM = 10_000;

/** The delivery fee of an order that pays `paid` for its clothes: free from the free delivery line. */
export function deliveryFeeFor(
  paid: number,
  mode: DeliveryType,
  { homeFee, deskFee }: { homeFee: number; deskFee: number },
) {
  if (paid >= FREE_DELIVERY_FROM) return 0;
  return mode === 'home' ? homeFee : deskFee;
}

/** The most E-com accepts as the cash to collect on one parcel (DZD). */
export const MAX_ORDER_TOTAL = 150_000;
