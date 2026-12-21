import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { issueCoupon } from '../coupons/coupon-lifecycle.js';
import {
  CarrierBusyException,
  DeliveryCarrier,
  type ParcelRequest,
} from '../delivery/delivery-carrier.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  claimableWhere,
  mustReconcile,
  retryAtAfterFailure,
  SWEEP_BATCH_SIZE,
  sweepableWhere,
} from './shipment-state.js';

const SWEEP_INTERVAL_MS = 60 * 1000;

/** Creates the carrier parcel of an order, safely under retries and crashes. */
@Injectable()
export class OrderShipmentService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(OrderShipmentService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly carrier: DeliveryCarrier,
  ) {}

  onApplicationBootstrap() {
    if (process.env.NODE_ENV === 'test' || !this.carrier.isConfigured()) return;
    this.timer = setInterval(() => {
      this.sweep().catch((error: unknown) =>
        this.logger.error(`Parcel sweep failed: ${String(error)}`),
      );
    }, SWEEP_INTERVAL_MS);
    this.timer.unref();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  /**
   * Creates, one after the other, the parcels that failed for a temporary reason
   * and whose retry time came, and takes over stale claims. At most five per
   * run, oldest first, so a long outage never bursts the carrier quota. The
   * claim in `createParcel` keeps a concurrent sweep or an admin retry safe.
   */
  async sweep(): Promise<number> {
    const due = await this.prisma.order.findMany({
      where: sweepableWhere(new Date()),
      orderBy: { id: 'asc' },
      take: SWEEP_BATCH_SIZE,
      select: { id: true },
    });
    for (const { id } of due) {
      await this.createParcel(id);
    }
    return due.length;
  }

  /**
   * Takes the claim with a conditional update (only one caller wins), then
   * creates the parcel. After an earlier attempt the carrier is asked first,
   * because it may have created the parcel before we crashed or failed to save
   * it. Never throws for a carrier problem: the order keeps `failed` and the
   * reason, and it can be retried. A temporary cause also sets `shipmentRetryAt`,
   * so the sweep retries it; a permanent one leaves it null.
   */
  async createParcel(orderId: number): Promise<void> {
    const now = new Date();
    const before = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: { shipmentStatus: true, status: true },
    });
    if (!before || before.status === 'cancelled' || before.status === 'returned') {
      return;
    }

    // `shipmentStatus` pins the state we decided from, so a racing worker cannot slip in between.
    const claim = await this.prisma.order.updateMany({
      where: {
        id: orderId,
        shipmentStatus: before.shipmentStatus,
        ...claimableWhere(now),
      },
      data: {
        shipmentStatus: 'creating',
        shipmentClaimedAt: now,
        shipmentError: null,
        shipmentRetryAt: null,
      },
    });
    if (claim.count === 0) return;

    try {
      const existing = mustReconcile(before.shipmentStatus)
        ? await this.carrier.findParcelByOrderId(String(orderId))
        : null;
      const parcel = existing ?? (await this.carrier.createParcel(await this.parcelRequest(orderId)));
      await this.finish(orderId, now, {
        shipmentStatus: 'created',
        trackingNumber: parcel.trackingNumber,
        shipmentError: null,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const retryAt = retryAtAfterFailure(
        error instanceof CarrierBusyException ? error.retryAt : null,
        new Date(),
      );
      this.logger.error(
        `Parcel of order ${orderId} failed${retryAt ? `, retry at ${retryAt.toISOString()}` : ''}: ${message}`,
      );
      await this.finish(orderId, now, {
        shipmentStatus: 'failed',
        shipmentError: message.slice(0, 500),
        shipmentRetryAt: retryAt,
      });
    }
  }

  /** Best effort: the order is already cancelled, a parcel that stays is for the owner to handle. */
  async cancelParcel(trackingNumber: string): Promise<void> {
    try {
      await this.carrier.cancel(trackingNumber);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Parcel ${trackingNumber} could not be cancelled: ${message}`);
    }
  }

  /**
   * Writes the outcome only if this caller still holds the claim. A created
   * parcel gets its coupon in the same transaction, so the code is there when
   * the parcel is packed.
   */
  private finish(
    orderId: number,
    claimedAt: Date,
    data: {
      shipmentStatus: 'created' | 'failed';
      trackingNumber?: string;
      shipmentError: string | null;
      shipmentRetryAt?: Date | null;
    },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const saved = await tx.order.updateMany({
        where: { id: orderId, shipmentStatus: 'creating', shipmentClaimedAt: claimedAt },
        data,
      });
      if (saved.count > 0 && data.shipmentStatus === 'created') {
        await issueCoupon(tx, orderId);
      }
    });
  }

  private async parcelRequest(orderId: number): Promise<ParcelRequest> {
    const order = await this.prisma.order.findUniqueOrThrow({
      where: { id: orderId },
      include: { items: { orderBy: { id: 'asc' } } },
    });
    const isDesk = order.deliveryType === 'desk';
    return {
      orderId: String(order.id),
      recipientName: order.customerName,
      phone: order.phone,
      wilayaId: order.wilayaId,
      communeName: order.commune,
      address: (isDesk ? order.stopDeskName : order.address) ?? '',
      ...(isDesk && order.stopDeskId ? { stopDeskId: order.stopDeskId } : {}),
      price: order.total,
      items: order.items.map((item) => ({ name: item.productName, quantity: item.quantity })),
      ...(order.note ? { remark: order.note } : {}),
    };
  }
}
