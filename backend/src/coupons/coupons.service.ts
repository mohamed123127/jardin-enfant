import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { toPage, toSkipTake } from '../common/pagination.js';
import type { Coupon, Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { couponStatus, newCouponCode, oneYearAfter } from './coupon.js';
import type { CouponListQuery, CreateCouponDto } from './coupons.schema.js';

const toDto = (coupon: Coupon, now = new Date()) => ({
  id: coupon.id,
  code: coupon.code,
  value: coupon.value,
  status: couponStatus(coupon, now),
  earnedOrderId: coupon.earnedOrderId,
  redeemedOrderId: coupon.redeemedOrderId,
  expiresAt: coupon.expiresAt,
  createdAt: coupon.createdAt,
});

@Injectable()
export class CouponsService {
  constructor(private readonly prisma: PrismaService) {}

  /** What the checkout may know: whether the code works now, and for how much. */
  async check(code: string) {
    const coupon = await this.prisma.coupon.findUnique({ where: { code } });
    return coupon && couponStatus(coupon, new Date()) === 'active'
      ? { valid: true as const, value: coupon.value }
      : { valid: false as const };
  }

  async findAll(query: CouponListQuery) {
    const where: Prisma.CouponWhereInput = query.search
      ? { code: { contains: query.search } }
      : {};
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.coupon.count({ where }),
      this.prisma.coupon.findMany({
        where,
        ...toSkipTake(query),
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
    ]);
    return toPage(rows.map((row) => toDto(row)), total, query);
  }

  /** Used, and remaining (active or still waiting for a delivery). `waiting` is part of `remaining`. */
  async stats() {
    const coupons = await this.prisma.coupon.findMany({
      // A disabled coupon counts nowhere.
      where: { disabledAt: null },
    });
    const now = new Date();
    const used = { count: 0, total: 0 };
    const remaining = { count: 0, total: 0 };
    const waiting = { count: 0, total: 0 };
    const add = (bucket: typeof used, value: number) => {
      bucket.count += 1;
      bucket.total += value;
    };
    for (const coupon of coupons) {
      const status = couponStatus(coupon, now);
      if (status === 'used') add(used, coupon.value);
      if (status === 'active' || status === 'waiting') add(remaining, coupon.value);
      if (status === 'waiting') add(waiting, coupon.value);
    }
    return { used, remaining, waiting };
  }

  /** A coupon made by hand works right away. */
  async create({ value, expiresOn }: CreateCouponDto) {
    const now = new Date();
    // The end of that day in Algeria (UTC+1 all year).
    const expiresAt = expiresOn ? new Date(`${expiresOn}T23:59:59.999+01:00`) : oneYearAfter(now);
    // Codes come from a billion: a clash is rare enough to just draw again.
    for (;;) {
      const [coupon] = await this.prisma.coupon.createManyAndReturn({
        data: [{ code: newCouponCode(), value, activatedAt: now, expiresAt }],
        skipDuplicates: true,
      });
      if (coupon) return toDto(coupon, now);
    }
  }

  /**
   * Activating a coupon undoes what stopped it:
   * - the order that used it was cancelled or returned: it can be used again;
   * - the order that earned it was cancelled or returned, so no delivery will
   *   ever start it: it starts now.
   * A coupon whose order is still on its way keeps waiting for the delivery.
   */
  async setEnabled(id: number, enabled: boolean) {
    await this.prisma.$transaction(async (tx) => {
      const coupon = await tx.coupon.findUnique({
        where: { id },
        include: {
          earnedOrder: { select: { status: true } },
          redeemedOrder: { select: { status: true } },
        },
      });
      if (!coupon) throw new NotFoundException(`Coupon ${id} not found`);
      if (!enabled) {
        if (couponStatus(coupon, new Date()) === 'used') {
          throw new BadRequestException('A used coupon cannot be deactivated');
        }
        await tx.coupon.updateMany({
          where: { id, disabledAt: null },
          data: { disabledAt: new Date() },
        });
        return;
      }
      const dead = (status: string | undefined) => status === 'cancelled' || status === 'returned';
      const now = new Date();
      await tx.coupon.update({
        where: { id },
        data: {
          disabledAt: null,
          ...(dead(coupon.redeemedOrder?.status) ? { redeemedOrderId: null } : {}),
          ...(!coupon.activatedAt && dead(coupon.earnedOrder?.status)
            ? { activatedAt: now, expiresAt: oneYearAfter(now) }
            : {}),
        },
      });
    });
    return toDto(await this.prisma.coupon.findUniqueOrThrow({ where: { id } }));
  }
}
