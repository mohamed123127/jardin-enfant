import { validationException } from '../common/configure-app.js';
import type { Prisma } from '../generated/prisma/client.js';
import {
  couponValueFor,
  fullPricePieces,
  newCouponCode,
  oneYearAfter,
  spendableWhere,
} from './coupon.js';

/** What a coupon goes through as orders move. Each step runs inside the caller's transaction. */
type Tx = Prisma.TransactionClient;

const CODE_ATTEMPTS = 5;

export const invalidCoupon = () =>
  validationException([{ message: 'This coupon is not valid', path: ['couponCode'] }]);

/**
 * Gives an order the coupon it earns, once. Nothing while the earning switch is
 * off, or for a cancelled or returned order, one that used a coupon, or one with only promo pieces. A delivered
 * order gets its coupon already active.
 */
export async function issueCoupon(tx: Tx, orderId: number): Promise<void> {
  const settings = await tx.setting.findUniqueOrThrow({
    where: { id: 1 },
    select: { couponsEarning: true },
  });
  if (!settings.couponsEarning) return;
  // Locks the order, so it cannot be cancelled between this check and the insert.
  await tx.$queryRaw`SELECT 1 FROM "orders" WHERE "id" = ${orderId} FOR UPDATE`;
  const order = await tx.order.findUniqueOrThrow({
    where: { id: orderId },
    select: {
      status: true,
      deliveredAt: true,
      couponCode: true,
      items: { select: { unitPrice: true, oldPrice: true, quantity: true } },
    },
  });
  if (order.status === 'cancelled' || order.status === 'returned' || order.couponCode) return;
  const value = couponValueFor(fullPricePieces(order.items));
  if (value === 0) return;

  for (let attempt = 0; attempt < CODE_ATTEMPTS; attempt++) {
    // Skips on a taken code as well as on an order that already has its coupon.
    await tx.coupon.createMany({
      data: [{ code: newCouponCode(), value, earnedOrderId: orderId }],
      skipDuplicates: true,
    });
    const coupon = await tx.coupon.findUnique({ where: { earnedOrderId: orderId } });
    if (!coupon) continue;
    if (order.status === 'delivered' && !coupon.activatedAt) {
      const start = order.deliveredAt ?? new Date();
      await tx.coupon.update({
        where: { id: coupon.id },
        data: { activatedAt: start, expiresAt: oneYearAfter(start) },
      });
    }
    return;
  }
  throw new Error(`No free coupon code for order ${orderId}`);
}

/** An order that is cancelled or returned kills the coupon it earned and the one it used. */
export async function disableCouponsOfOrder(tx: Tx, orderId: number): Promise<void> {
  await tx.coupon.updateMany({
    where: {
      OR: [{ earnedOrderId: orderId }, { redeemedOrderId: orderId }],
      disabledAt: null,
    },
    data: { disabledAt: new Date() },
  });
}

/** The check and the spending are one statement: a coupon pays for one order only. */
export async function spendCoupon(tx: Tx, code: string, orderId: number): Promise<void> {
  const spent = await tx.coupon.updateMany({
    where: { code, ...spendableWhere(new Date()) },
    data: { redeemedOrderId: orderId },
  });
  if (spent.count === 0) throw invalidCoupon();
}
