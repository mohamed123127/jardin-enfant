import { randomInt } from 'node:crypto';
import type { Prisma } from '../generated/prisma/client.js';

/** No 0 O 1 I: the code is copied by hand from a card. */
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export const CODE_LENGTH = 6;

export const newCouponCode = () =>
  Array.from({ length: CODE_LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

/** DZD earned by an order of `pieces` full price pieces. The store shows the same table (store/src/lib/loyalty.ts). */
export function couponValueFor(pieces: number): number {
  if (pieces < 1) return 0;
  if (pieces <= 3) return [400, 700, 1000][pieces - 1]!;
  return 1000 + (pieces - 3) * 200;
}

/** The pieces that count toward a coupon: those that were not on promo when ordered. */
export const fullPricePieces = (
  items: readonly { unitPrice: number; oldPrice: number | null; quantity: number }[],
) =>
  items
    .filter((item) => !(item.oldPrice !== null && item.oldPrice > item.unitPrice))
    .reduce((sum, item) => sum + item.quantity, 0);

export function oneYearAfter(date: Date): Date {
  const later = new Date(date);
  later.setUTCFullYear(later.getUTCFullYear() + 1);
  return later;
}

export type CouponStatus = 'disabled' | 'used' | 'waiting' | 'expired' | 'active';

export interface CouponState {
  disabledAt: Date | null;
  redeemedOrderId: number | null;
  activatedAt: Date | null;
  expiresAt: Date | null;
}

/** Never stored. The first rule that matches wins. */
export function couponStatus(coupon: CouponState, now: Date): CouponStatus {
  if (coupon.disabledAt) return 'disabled';
  if (coupon.redeemedOrderId !== null) return 'used';
  if (!coupon.activatedAt) return 'waiting';
  if (coupon.expiresAt && coupon.expiresAt <= now) return 'expired';
  return 'active';
}

/** `couponStatus(c, now) === 'active'` as the filter of the conditional update that spends a coupon. */
export const spendableWhere = (now: Date): Prisma.CouponWhereInput => ({
  disabledAt: null,
  redeemedOrderId: null,
  activatedAt: { not: null },
  OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
});
