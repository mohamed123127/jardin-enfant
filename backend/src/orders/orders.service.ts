import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { validationException } from '../common/configure-app.js';
import { toPage, toSkipTake } from '../common/pagination.js';
import { couponStatus, couponValueFor, fullPricePieces } from '../coupons/coupon.js';
import {
  disableCouponsOfOrder,
  invalidCoupon,
  issueCoupon,
  spendCoupon,
} from '../coupons/coupon-lifecycle.js';
import { DeliveryCarrier, type CarrierStopDesk } from '../delivery/delivery-carrier.js';
import { AdminMailer } from '../email/admin-mailer.js';
import { buildOrderEmail } from '../email/order-email.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PurchaseReporter } from '../meta/purchase-reporter.js';
import type { PurchaseTracking } from '../meta/purchase-event.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { applyOffers, type ActiveOffer } from './offers.js';
import { deliveryFeeFor, MAX_ORDER_TOTAL } from './delivery-fee.js';
import { OrderShipmentService } from './order-shipment.service.js';
import { sizeLabel } from '../sizes/size-label.js';
import { canMoveTo, releasesStock } from './order-status.js';
import { canClaim } from './shipment-state.js';
import type {
  CreateOrderDto,
  OrderListQuery,
  UpdateOrderDto,
  UpdateOrderStatusDto,
} from './orders.schema.js';

export const MAX_ORDERS_PER_PHONE_PER_DAY = 5;

const detailSelect = {
  id: true,
  publicId: true,
  customerName: true,
  phone: true,
  commune: true,
  address: true,
  deliveryType: true,
  stopDeskId: true,
  stopDeskName: true,
  subtotal: true,
  discount: true,
  couponCode: true,
  deliveryFee: true,
  total: true,
  status: true,
  note: true,
  deliveredAt: true,
  createdAt: true,
  updatedAt: true,
  trackingNumber: true,
  shipmentStatus: true,
  wilaya: { select: { id: true, nameFr: true, nameAr: true } },
  items: {
    orderBy: { id: 'asc' },
    select: {
      id: true,
      variantId: true,
      productId: true,
      productName: true,
      sizeName: true,
      colorName: true,
      unitPrice: true,
      unitCost: true,
      quantity: true,
    },
  },
} satisfies Prisma.OrderSelect;

const trackingSelect = {
  id: true,
  publicId: true,
  createdAt: true,
  status: true,
  customerName: true,
  phone: true,
  commune: true,
  address: true,
  deliveryType: true,
  stopDeskName: true,
  subtotal: true,
  discount: true,
  deliveryFee: true,
  total: true,
  trackingNumber: true,
  wilaya: { select: { id: true, nameFr: true, nameAr: true } },
  items: {
    orderBy: { id: 'asc' },
    select: {
      productId: true,
      productName: true,
      sizeName: true,
      colorName: true,
      unitPrice: true,
      oldPrice: true,
      quantity: true,
    },
  },
} satisfies Prisma.OrderSelect;

interface ProductImage {
  productId: number;
  path: string;
  isMain: boolean;
  color: { nameFr: string } | null;
}

/** A line keeps only its product id and color name: the image of that color, else the product's main image, else none. */
function lineImagePath(
  item: { productId: number | null; colorName: string },
  images: ProductImage[],
): string | null {
  const own = images.filter((image) => image.productId === item.productId);
  const inColor = own.filter((image) => image.color?.nameFr === item.colorName);
  return (inColor.find((i) => i.isMain) ?? inColor[0] ?? own.find((i) => i.isMain))?.path ?? null;
}

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly carrier: DeliveryCarrier,
    private readonly shipments: OrderShipmentService,
    private readonly mailer: AdminMailer,
    private readonly reporter: PurchaseReporter,
  ) {}

  async findAll(query: OrderListQuery) {
    const where: Prisma.OrderWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.search ? this.searchFilter(query.search) : {}),
    };
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.order.count({ where }),
      this.prisma.order.findMany({
        where,
        ...toSkipTake(query),
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: {
          ...detailSelect,
          items: { select: { quantity: true } },
        },
      }),
    ]);
    const data = rows.map(({ items, ...order }) => ({
      ...order,
      itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    }));
    return toPage(data, total, query);
  }

  /** The admin's view: it also shows the coupon this order earned, to write on the card in the parcel. */
  async findOne(id: number) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      select: { ...detailSelect, earnedCoupon: true },
    });
    if (!order) throw new NotFoundException(`Order ${id} not found`);
    const { earnedCoupon, items, ...rest } = order;
    const productIds = [...new Set(items.flatMap((i) => (i.productId == null ? [] : [i.productId])))];
    const images = await this.prisma.image.findMany({
      where: { productId: { in: productIds } },
      orderBy: { id: 'asc' },
      select: { productId: true, path: true, isMain: true, color: { select: { nameFr: true } } },
    });
    return {
      ...rest,
      items: items.map((item) => ({ ...item, imagePath: lineImagePath(item, images) })),
      earnedCoupon: earnedCoupon && {
        code: earnedCoupon.code,
        value: earnedCoupon.value,
        status: couponStatus(earnedCoupon, new Date()),
      },
    };
  }

  /**
   * The checkout. In one transaction: every unit is taken from the stock (a
   * unit that is gone makes the whole order fail with 409 and nothing changes),
   * the prices are read from the database, and the fee comes from the wilaya.
   * The browser sends only ids, quantities and a coupon code, never a price.
   * A coupon that cannot be spent fails the order like missing stock does.
   *
   * `requestId` makes it safe to send twice: the second request gets the first
   * order back, and the stock is taken once. After the commit the parcel, the
   * admin email and the Meta Purchase run together. None of them can fail the order.
   */
  async create(dto: CreateOrderDto) {
    const replay = await this.findByRequestId(dto.requestId);
    if (replay) return replay;

    // Fake-order bots: one phone number places only so many orders a day.
    const recent = await this.prisma.order.count({
      where: { phone: dto.phone, createdAt: { gte: new Date(Date.now() - 24 * 3600_000) } },
    });
    if (recent >= MAX_ORDERS_PER_PHONE_PER_DAY) {
      throw new HttpException(
        'Too many orders for this phone number today',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const wilaya = await this.prisma.wilaya.findUnique({
      where: { id: dto.wilayaId },
    });
    if (!wilaya) {
      throw validationException([
        { message: `Wilaya ${dto.wilayaId} not found`, path: ['wilayaId'] },
      ]);
    }
    const modeFee = dto.deliveryType === 'home' ? wilaya.homeFee : wilaya.deskFee;
    // A fee of 0 means the owner has not set this mode up for the wilaya.
    if (modeFee <= 0) {
      throw validationException([
        {
          message: `This delivery mode is not available in ${wilaya.nameFr}`,
          path: ['deliveryType'],
        },
      ]);
    }
    const desk =
      dto.deliveryType === 'desk' ? await this.findStopDesk(dto.wilayaId, dto.stopDeskId) : null;

    const quantities = new Map<number, number>();
    for (const { variantId, quantity } of dto.items) {
      quantities.set(variantId, (quantities.get(variantId) ?? 0) + quantity);
    }

    let id: number;
    try {
      id = await this.prisma.$transaction(async (tx) => {
        const variants = await tx.variant.findMany({
          where: { id: { in: [...quantities.keys()] }, product: { isVisible: true } },
          include: { size: true, color: true, product: true },
        });
        const byId = new Map(variants.map((v) => [v.id, v]));

        const lines = [...quantities].map(([variantId, quantity]) => {
          const v = byId.get(variantId);
          if (!v) {
            throw validationException([
              { message: `Variant ${variantId} is not available`, path: ['items'] },
            ]);
          }
          return {
            variantId,
            productId: v.productId,
            productName: v.product.name,
            sizeName: sizeLabel(v.size),
            colorName: v.color.nameFr,
            unitPrice: v.product.sellingPrice,
            oldPrice: v.product.oldPrice,
            unitCost: v.product.purchasePrice,
            quantity,
          };
        });
        // Offer discounts split a line in two: the discounted pieces, then the others.
        const priced = applyOffers(lines, await activeOffers(tx, lines.map((l) => l.productId)));
        const subtotal = priced.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
        const coupon = dto.couponCode
          ? await tx.coupon.findUnique({ where: { code: dto.couponCode } })
          : null;
        if (dto.couponCode && !coupon) throw invalidCoupon();
        // What the coupon has above the price of the clothes is lost: it never pays the delivery.
        const discount = Math.min(coupon?.value ?? 0, subtotal);
        const deliveryFee = deliveryFeeFor(subtotal - discount, dto.deliveryType, wilaya);
        const total = subtotal - discount + deliveryFee;
        // The carrier refuses a parcel above this total, so refuse the order before it takes stock.
        if (total > MAX_ORDER_TOTAL) {
          throw validationException([
            {
              message: `An order cannot exceed ${MAX_ORDER_TOTAL} DA`,
              path: ['items'],
            },
          ]);
        }

        for (const line of lines) {
          // The stock check and the decrement are one statement: no oversell.
          const taken = await tx.variant.updateMany({
            where: { id: line.variantId, stock: { gte: line.quantity } },
            data: { stock: { decrement: line.quantity } },
          });
          if (taken.count === 0) {
            throw new ConflictException(
              `Not enough stock for ${line.productName} (${line.sizeName}, ${line.colorName})`,
            );
          }
        }

        const order = await tx.order.create({
          data: {
            requestId: dto.requestId,
            customerName: dto.customerName,
            phone: dto.phone,
            wilayaId: dto.wilayaId,
            commune: dto.commune,
            address: dto.address ?? null,
            deliveryType: dto.deliveryType,
            stopDeskId: desk?.id ?? null,
            stopDeskName: desk?.name ?? null,
            note: dto.note ?? null,
            subtotal,
            discount,
            couponCode: coupon?.code ?? null,
            deliveryFee,
            total,
            items: { create: priced },
          },
          select: { id: true },
        });
        if (coupon) await spendCoupon(tx, coupon.code, order.id);
        return order.id;
      });
    } catch (error) {
      // The same request ran at the same time and won: a duplicate requestId,
      // or the stock it took. Its transaction was rolled back, so nothing is taken twice.
      const winner = await this.findByRequestId(dto.requestId);
      if (winner) return winner;
      throw error;
    }

    await this.runSideEffects(id, desk, dto.tracking);
    // Not `findOne`: the customer must not see the coupon before the parcel reaches them.
    return this.prisma.order.findUniqueOrThrow({ where: { id }, select: detailSelect });
  }

  /**
   * The prices of a cart once the offer discounts are in. The store shows these
   * numbers; `create` charges the same ones. Variants that cannot be bought are left out.
   */
  async quote(items: { variantId: number; quantity: number }[]) {
    const quantities = new Map<number, number>();
    for (const { variantId, quantity } of items) {
      quantities.set(variantId, (quantities.get(variantId) ?? 0) + quantity);
    }
    const variants = await this.prisma.variant.findMany({
      where: { id: { in: [...quantities.keys()] }, product: { isVisible: true } },
      select: { id: true, productId: true, product: { select: { sellingPrice: true, oldPrice: true } } },
    });
    const lines = variants.map((v) => ({
      variantId: v.id,
      productId: v.productId,
      unitPrice: v.product.sellingPrice,
      oldPrice: v.product.oldPrice,
      quantity: quantities.get(v.id) ?? 0,
    }));
    const priced = applyOffers(lines, await activeOffers(this.prisma, lines.map((l) => l.productId)));
    const sum = (list: { unitPrice: number; quantity: number }[]) =>
      list.reduce((n, l) => n + l.unitPrice * l.quantity, 0);
    return { lines: priced, subtotal: sum(priced), savings: sum(lines) - sum(priced) };
  }

  async track(publicId: string) {
    const order = await this.prisma.order.findUnique({
      where: { publicId },
      select: trackingSelect,
    });
    if (!order) throw new NotFoundException('Order not found');
    const events = order.trackingNumber
      ? await this.carrier.track(order.trackingNumber).catch((error: unknown) => {
          this.logger.warn(`Tracking of order ${order.id} unavailable: ${String(error)}`);
          return [];
        })
      : [];
    return { ...order, events };
  }

  /** Tries the parcel again for an order that has none, failed, or whose attempt went stale. */
  async retryShipment(id: number) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      select: { status: true, shipmentStatus: true, shipmentClaimedAt: true },
    });
    if (!order) throw new NotFoundException(`Order ${id} not found`);
    if (order.status === 'cancelled' || order.status === 'returned') {
      throw new BadRequestException(`A ${order.status} order gets no parcel`);
    }
    if (!canClaim(order.shipmentStatus, order.shipmentClaimedAt, new Date())) {
      throw new ConflictException(
        order.shipmentStatus === 'created'
          ? 'The parcel is already created'
          : 'The parcel is being created',
      );
    }
    await this.shipments.createParcel(id);
    return this.findOne(id);
  }

  private async findByRequestId(requestId: string) {
    return this.prisma.order.findUnique({
      where: { requestId },
      select: detailSelect,
    });
  }

  private async findStopDesk(wilayaId: number, stopDeskId: string | undefined): Promise<CarrierStopDesk> {
    const desks = await this.carrier.stopDesks(wilayaId);
    const desk = desks.find((d) => d.id === stopDeskId);
    if (!desk) {
      throw validationException([
        { message: 'This stop desk does not exist in this wilaya', path: ['stopDeskId'] },
      ]);
    }
    return desk;
  }

  /** The parcel, the email and the Purchase run together; the email waits for the parcel to have its tracking number. */
  private async runSideEffects(
    id: number,
    desk: CarrierStopDesk | null,
    tracking: PurchaseTracking | undefined,
  ) {
    const parcel = this.shipments.createParcel(id);
    const results = await Promise.allSettled([
      parcel,
      parcel.catch(() => undefined).then(() => this.emailAdmin(id, desk)),
      this.reportPurchase(id, tracking),
    ]);
    const names = ['parcel', 'admin email', 'Meta purchase'];
    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        this.logger.error(`Order ${id}: ${names[index]} failed: ${String(result.reason)}`);
      }
    });
  }

  private async emailAdmin(id: number, desk: CarrierStopDesk | null) {
    const order = await this.prisma.order.findUniqueOrThrow({
      where: { id },
      include: { wilaya: true, items: { orderBy: { id: 'asc' } } },
    });
    const dashboard = process.env.DASHBOARD_URL?.replace(/\/$/, '');
    await this.mailer.sendNewOrder(
      buildOrderEmail({
        ...order,
        stopDeskAddress: desk?.address ?? null,
        orderLink: dashboard ? `${dashboard}/orders` : '',
      }),
    );
  }

  private async reportPurchase(id: number, tracking: PurchaseTracking | undefined) {
    const order = await this.prisma.order.findUniqueOrThrow({
      where: { id },
      include: { wilaya: true, items: true },
    });
    await this.reporter.reportPurchase({
      id: order.id,
      createdAt: order.createdAt,
      customerName: order.customerName,
      phone: order.phone,
      commune: order.commune,
      wilayaName: order.wilaya.nameFr,
      total: order.total,
      items: order.items,
      tracking,
    });
  }

  /**
   * The admin fixes an order that has not left (pending or confirmed): contact,
   * delivery, and the items. New items are priced again from the database with
   * the offers; the units of the old items go back and the new ones are taken
   * in the same transaction, so a variant without enough stock fails the edit
   * with 409 and nothing changes. A parcel that already exists at the carrier
   * is cancelled and made again, so it carries the new content.
   */
  async update(id: number, dto: UpdateOrderDto) {
    const { oldTracking, parcelStale } = await this.prisma.$transaction(async (tx) => {
      // Locks the order: two edits, or an edit and a status change, never overlap.
      await tx.$queryRaw`SELECT 1 FROM "orders" WHERE "id" = ${id} FOR UPDATE`;
      const order = await tx.order.findUnique({ where: { id }, include: { items: true } });
      if (!order) throw new NotFoundException(`Order ${id} not found`);
      if (order.status !== 'pending' && order.status !== 'confirmed') {
        throw new BadRequestException('An order that has left or ended can no longer be edited');
      }

      const wilayaId = dto.wilayaId ?? order.wilayaId;
      const deliveryType = dto.deliveryType ?? order.deliveryType;
      const wilaya = await tx.wilaya.findUnique({ where: { id: wilayaId } });
      if (!wilaya) {
        throw validationException([{ message: `Wilaya ${wilayaId} not found`, path: ['wilayaId'] }]);
      }
      const address = dto.address !== undefined ? dto.address : order.address;
      const placeChanged = wilayaId !== order.wilayaId || deliveryType !== order.deliveryType;

      let desk: CarrierStopDesk | null = null;
      if (deliveryType === 'desk') {
        if (placeChanged || dto.stopDeskId) {
          if (!dto.stopDeskId) {
            throw validationException([
              { message: 'The stop desk is required for stop desk delivery', path: ['stopDeskId'] },
            ]);
          }
          desk = await this.findStopDesk(wilayaId, dto.stopDeskId);
        }
      } else if (!address) {
        throw validationException([
          { message: 'The address is required for home delivery', path: ['address'] },
        ]);
      }
      if ((deliveryType === 'home' ? wilaya.homeFee : wilaya.deskFee) <= 0) {
        throw validationException([
          {
            message: `This delivery mode is not available in ${wilaya.nameFr}`,
            path: ['deliveryType'],
          },
        ]);
      }

      // Items: the old units go back, the new ones are taken.
      let lines: Prisma.OrderItemCreateWithoutOrderInput[] | null = null;
      if (dto.items) {
        const quantities = new Map<number, number>();
        for (const { variantId, quantity } of dto.items) {
          quantities.set(variantId, (quantities.get(variantId) ?? 0) + quantity);
        }
        const variants = await tx.variant.findMany({
          where: { id: { in: [...quantities.keys()] } },
          include: { size: true, color: true, product: true },
        });
        const byId = new Map(variants.map((v) => [v.id, v]));
        const raw = [...quantities].map(([variantId, quantity]) => {
          const v = byId.get(variantId);
          if (!v) {
            throw validationException([
              { message: `Variant ${variantId} is not available`, path: ['items'] },
            ]);
          }
          return {
            variantId,
            productId: v.productId,
            productName: v.product.name,
            sizeName: sizeLabel(v.size),
            colorName: v.color.nameFr,
            unitPrice: v.product.sellingPrice,
            oldPrice: v.product.oldPrice,
            unitCost: v.product.purchasePrice,
            quantity,
          };
        });
        const give = new Map<number, number>();
        for (const item of order.items) {
          if (item.variantId !== null) {
            give.set(item.variantId, (give.get(item.variantId) ?? 0) + item.quantity);
          }
        }
        // Fixed order, so two edits never wait for each other's rows.
        for (const [variantId, quantity] of [...give].sort((a, b) => a[0] - b[0])) {
          await tx.variant.updateMany({
            where: { id: variantId },
            data: { stock: { increment: quantity } },
          });
        }
        for (const line of [...raw].sort((a, b) => a.variantId - b.variantId)) {
          const taken = await tx.variant.updateMany({
            where: { id: line.variantId, stock: { gte: line.quantity } },
            data: { stock: { decrement: line.quantity } },
          });
          if (taken.count === 0) {
            throw new ConflictException(
              `Not enough stock for ${line.productName} (${line.sizeName}, ${line.colorName})`,
            );
          }
        }
        lines = applyOffers(raw, await activeOffers(tx, raw.map((l) => l.productId)));
      }

      const subtotal = lines
        ? lines.reduce((n, l) => n + l.unitPrice * l.quantity, 0)
        : order.subtotal;
      let discount = order.discount;
      if (lines && order.couponCode) {
        const coupon = await tx.coupon.findUnique({ where: { code: order.couponCode } });
        discount = Math.min(coupon?.value ?? 0, subtotal);
      }
      const deliveryFee = deliveryFeeFor(subtotal - discount, deliveryType, wilaya);
      const total = subtotal - discount + deliveryFee;
      if (total > MAX_ORDER_TOTAL) {
        throw validationException([
          { message: `An order cannot exceed ${MAX_ORDER_TOTAL} DA`, path: ['items'] },
        ]);
      }

      const { items: _items, stopDeskId: _stopDeskId, ...fields } = dto;
      await tx.order.update({
        where: { id },
        data: {
          ...fields,
          wilayaId,
          deliveryType,
          ...(deliveryType === 'home'
            ? { stopDeskId: null, stopDeskName: null }
            : desk
              ? { stopDeskId: desk.id, stopDeskName: desk.name }
              : {}),
          subtotal,
          discount,
          deliveryFee,
          total,
          ...(lines ? { items: { deleteMany: {}, create: lines } } : {}),
        },
      });

      // The coupon this order earns depends on its full-price pieces.
      if (lines && !order.couponCode) {
        const earned = await tx.coupon.findUnique({ where: { earnedOrderId: id } });
        if (earned && !earned.redeemedOrderId) {
          const value = couponValueFor(
            fullPricePieces(lines.map((l) => ({ ...l, oldPrice: l.oldPrice ?? null }))),
          );
          if (value === 0) await tx.coupon.delete({ where: { id: earned.id } });
          else if (value !== earned.value) {
            await tx.coupon.update({ where: { id: earned.id }, data: { value } });
          }
        }
      }

      // The parcel carries the contact, the address, the price and the items: any change but the note makes it stale.
      const changed = Object.keys(dto).some((key) => key !== 'note');
      const hasParcel = order.trackingNumber !== null && changed;
      if (hasParcel) {
        await tx.order.update({
          where: { id },
          data: { trackingNumber: null, shipmentStatus: 'none', shipmentError: null },
        });
      }
      return { oldTracking: hasParcel ? order.trackingNumber : null, parcelStale: hasParcel };
    });

    if (parcelStale && oldTracking) {
      await this.shipments.cancelParcel(oldTracking);
      await this.shipments.createParcel(id);
    }
    return this.findOne(id);
  }

  /**
   * Deletes the order for good. Units still held by a pending or confirmed
   * order go back to the stock; the parcel is cancelled; the coupon the order
   * used becomes usable again; the coupon it earned goes with it, unless
   * someone already spent it.
   */
  async remove(id: number) {
    const trackingNumber = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM "orders" WHERE "id" = ${id} FOR UPDATE`;
      const order = await tx.order.findUnique({ where: { id }, include: { items: true } });
      if (!order) throw new NotFoundException(`Order ${id} not found`);
      const earned = await tx.coupon.findUnique({ where: { earnedOrderId: id } });
      if (earned?.redeemedOrderId) {
        throw new ConflictException('The coupon this order earned was already used');
      }
      if (order.status === 'pending' || order.status === 'confirmed') {
        const give = new Map<number, number>();
        for (const item of order.items) {
          if (item.variantId !== null) {
            give.set(item.variantId, (give.get(item.variantId) ?? 0) + item.quantity);
          }
        }
        for (const [variantId, quantity] of [...give].sort((a, b) => a[0] - b[0])) {
          await tx.variant.updateMany({
            where: { id: variantId },
            data: { stock: { increment: quantity } },
          });
        }
      }
      if (earned) await tx.coupon.delete({ where: { id: earned.id } });
      await tx.coupon.updateMany({
        where: { redeemedOrderId: id },
        data: { redeemedOrderId: null },
      });
      await tx.order.delete({ where: { id } });
      return order.trackingNumber;
    });
    if (trackingNumber) await this.shipments.cancelParcel(trackingNumber);
  }

  /** Every status change goes through here, the admin's and the carrier's. */
  async setStatus(id: number, { status }: UpdateOrderStatusDto) {
    const trackingNumber = await this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id },
        select: {
          status: true,
          trackingNumber: true,
          items: { select: { variantId: true, quantity: true } },
        },
      });
      if (!order) throw new NotFoundException(`Order ${id} not found`);
      if (!canMoveTo(order.status, status)) {
        throw new BadRequestException(
          `An order cannot go from ${order.status} to ${status}`,
        );
      }
      // Only one request can win the move: a second one finds the status changed.
      const moved = await tx.order.updateMany({
        where: { id, status: order.status },
        data: {
          status,
          ...(status === 'delivered' ? { deliveredAt: new Date() } : {}),
        },
      });
      if (moved.count === 0) {
        throw new ConflictException('The order was changed by someone else');
      }
      if (status === 'delivered') await issueCoupon(tx, id);
      if (releasesStock(status)) {
        for (const item of order.items) {
          // The variant is gone when it was deleted after the order.
          if (item.variantId === null) continue;
          await tx.variant.updateMany({
            where: { id: item.variantId },
            data: { stock: { increment: item.quantity } },
          });
        }
        // After the stock: the checkout locks stock then coupon, so this cannot deadlock with it.
        await disableCouponsOfOrder(tx, id);
      }
      return order.trackingNumber;
    });
    if (status === 'cancelled' && trackingNumber) {
      await this.shipments.cancelParcel(trackingNumber);
    }
    return this.findOne(id);
  }

  private searchFilter(search: string): Prisma.OrderWhereInput {
    const digits = search.replace(/[\s+]/g, '');
    return {
      OR: [
        ...(/^\d{1,9}$/.test(digits) ? [{ id: Number(digits) }] : []),
        { phone: { contains: digits } },
        { customerName: { contains: search, mode: 'insensitive' } },
      ],
    };
  }
}

/** The offers between the products of a cart that give a discount. */
async function activeOffers(
  db: Pick<PrismaService, 'productOffer'>,
  productIds: number[],
): Promise<ActiveOffer[]> {
  const ids = [...new Set(productIds)];
  const rows = await db.productOffer.findMany({
    where: { productId: { in: ids }, linkedProductId: { in: ids }, discountType: { not: null } },
    select: { id: true, productId: true, linkedProductId: true, discountType: true, discountValue: true },
  });
  return rows;
}
