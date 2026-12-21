import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { DeliveryCarrier, type TrackingEvent } from '../delivery/delivery-carrier.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { stepsTo } from './order-status.js';
import { OrdersService } from './orders.service.js';

const SYNC_INTERVAL_MS = 5 * 60 * 1000;
export const SYNC_BATCH_SIZE = 20;

/** The carrier statuses that move an order. A cancelled parcel does not: the owner decides that. */
const ORDER_STATUS_OF_PARCEL = {
  in_transit: 'shipped',
  delivered: 'delivered',
  returned: 'returned',
} as const;

/** Where the parcel is now: the latest event the carrier could classify. */
const targetStatus = (events: TrackingEvent[]) => {
  const latest = events.findLast((event) => event.status !== 'unknown')?.status;
  return latest && Object.hasOwn(ORDER_STATUS_OF_PARCEL, latest)
    ? ORDER_STATUS_OF_PARCEL[latest as keyof typeof ORDER_STATUS_OF_PARCEL]
    : null;
};

/** Follows the parcels at the carrier and moves their orders. */
@Injectable()
export class OrderTrackingService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(OrderTrackingService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly carrier: DeliveryCarrier,
    private readonly orders: OrdersService,
  ) {}

  onApplicationBootstrap() {
    if (process.env.NODE_ENV === 'test' || !this.carrier.isConfigured()) return;
    this.timer = setInterval(() => {
      this.sync().catch((error: unknown) =>
        this.logger.error(`Parcel tracking failed: ${String(error)}`),
      );
    }, SYNC_INTERVAL_MS);
    this.timer.unref();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  /**
   * Asks about the orders still on their way, those checked longest ago first.
   * Each status goes through `setStatus` one step at a time, so stock, money
   * and coupons follow as when the admin does it. An order that fails is tried
   * again on a later round.
   */
  async sync(): Promise<void> {
    const due = await this.prisma.order.findMany({
      where: {
        status: { in: ['pending', 'confirmed', 'shipped'] },
        trackingNumber: { not: null },
      },
      orderBy: [{ trackingCheckedAt: { sort: 'asc', nulls: 'first' } }, { id: 'asc' }],
      take: SYNC_BATCH_SIZE,
      select: { id: true, status: true, trackingNumber: true },
    });
    for (const order of due) {
      try {
        await this.prisma.order.update({
          where: { id: order.id },
          data: { trackingCheckedAt: new Date() },
        });
        const target = targetStatus(await this.carrier.track(order.trackingNumber!));
        if (!target) continue;
        for (const status of stepsTo(order.status, target)) {
          await this.orders.setStatus(order.id, { status });
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.warn(`Order ${order.id} could not be tracked: ${message}`);
      }
    }
  }
}
