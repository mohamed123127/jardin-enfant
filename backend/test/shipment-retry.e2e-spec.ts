import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { FakeDeliveryCarrier } from './fake-delivery-carrier.js';
import { OrderShipmentService } from '../src/orders/order-shipment.service.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, resetDatabase, seedVariant, validOrder } from './helpers.js';

const MINUTE = 60_000;

describe('Automatic parcel retry (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let carrier: FakeDeliveryCarrier;
  let shipments: OrderShipmentService;
  const http = () => request(app.getHttpServer());
  // Each order from its own phone: one phone may place only five a day.
  let phoneCounter = 0;
  const place = async (variantId: number) =>
    (
      await http()
        .post('/orders')
        .set('x-test-anonymous', '1')
        .send({ ...validOrder(variantId), phone: `05500000${String(++phoneCounter).padStart(2, '0')}` })
        .expect(201)
    ).body.id as number;
  const orderRow = (id: number) => prisma.order.findUniqueOrThrow({ where: { id } });
  const makeDue = (id: number) =>
    prisma.order.update({ where: { id }, data: { shipmentRetryAt: new Date(Date.now() - 1000) } });

  beforeAll(async () => {
    ({ app, prisma, carrier } = await createTestApp());
    shipments = app.get(OrderShipmentService);
    await prisma.wilaya.update({ where: { id: 16 }, data: { homeFee: 600, deskFee: 400 } });
  });
  afterAll(async () => {
    await prisma.wilaya.update({ where: { id: 16 }, data: { homeFee: 0, deskFee: 0 } });
    await app.close();
  });
  beforeEach(async () => {
    carrier.reset();
    await resetDatabase(prisma);
  });

  it('keeps a quota failure as failed with a retry time, then the sweep creates the parcel', async () => {
    const { variantId } = await seedVariant(prisma);
    const retryAt = new Date(Date.now() + 5 * MINUTE);
    carrier.busyUntil = retryAt;
    const id = await place(variantId);

    expect(await orderRow(id)).toMatchObject({ shipmentStatus: 'failed', shipmentRetryAt: retryAt });
    expect(await shipments.sweep()).toBe(0);

    carrier.busyUntil = null;
    await makeDue(id);
    expect(await shipments.sweep()).toBe(1);
    expect(await orderRow(id)).toMatchObject({
      shipmentStatus: 'created',
      trackingNumber: 'ECOM-1000',
      shipmentRetryAt: null,
      shipmentError: null,
    });
    expect(carrier.parcels).toHaveLength(1);
  });

  it('never retries sooner than a minute after the failure', async () => {
    const { variantId } = await seedVariant(prisma);
    carrier.busyUntil = new Date(Date.now() + 2000);
    const id = await place(variantId);
    const { shipmentRetryAt } = await orderRow(id);
    expect(shipmentRetryAt!.getTime()).toBeGreaterThanOrEqual(Date.now() + MINUTE - 5000);
  });

  it('puts a still busy carrier back to waiting instead of retrying in a loop', async () => {
    const { variantId } = await seedVariant(prisma);
    carrier.busyUntil = new Date(Date.now() + 5 * MINUTE);
    const id = await place(variantId);
    await makeDue(id);

    expect(await shipments.sweep()).toBe(1);
    const after = await orderRow(id);
    expect(after.shipmentStatus).toBe('failed');
    expect(after.shipmentRetryAt!.getTime()).toBeGreaterThan(Date.now());
    expect(await shipments.sweep()).toBe(0);
  });

  it('leaves a permanent failure without a retry time, and the sweep skips it', async () => {
    const { variantId } = await seedVariant(prisma);
    carrier.rejectingCreate = true;
    const id = await place(variantId);
    expect(await orderRow(id)).toMatchObject({
      shipmentStatus: 'failed',
      shipmentRetryAt: null,
      shipmentError: 'The carrier rejected the address',
    });

    carrier.rejectingCreate = false;
    expect(await shipments.sweep()).toBe(0);
    expect(carrier.parcels).toHaveLength(0);
    expect((await orderRow(id)).shipmentStatus).toBe('failed');
  });

  it('treats an outage that is not a quota or network error as permanent', async () => {
    const { variantId } = await seedVariant(prisma);
    carrier.failingCreate = true;
    const id = await place(variantId);
    expect((await orderRow(id)).shipmentRetryAt).toBeNull();
  });

  it('creates at most five parcels per sweep, oldest first', async () => {
    const { variantId } = await seedVariant(prisma, { stock: 20 });
    carrier.busyUntil = new Date(Date.now() + 5 * MINUTE);
    const ids: number[] = [];
    for (let i = 0; i < 7; i += 1) ids.push(await place(variantId));
    carrier.busyUntil = null;
    await Promise.all(ids.map(makeDue));

    expect(await shipments.sweep()).toBe(5);
    expect(carrier.parcels.map((p) => p.orderId)).toEqual(ids.slice(0, 5).map(String));
    expect(await shipments.sweep()).toBe(2);
    expect(carrier.parcels).toHaveLength(7);
  });

  it('takes over a stale claim but not a fresh one', async () => {
    const { variantId } = await seedVariant(prisma, { stock: 5 });
    const stale = await place(variantId);
    const fresh = await place(variantId);
    await prisma.order.update({
      where: { id: stale },
      data: { shipmentStatus: 'creating', shipmentClaimedAt: new Date(Date.now() - 3 * MINUTE), trackingNumber: null },
    });
    await prisma.order.update({
      where: { id: fresh },
      data: { shipmentStatus: 'creating', shipmentClaimedAt: new Date(), trackingNumber: null },
    });
    carrier.parcels = [];

    expect(await shipments.sweep()).toBe(1);
    expect((await orderRow(stale)).shipmentStatus).toBe('created');
    expect((await orderRow(fresh)).shipmentStatus).toBe('creating');
  });

  it('skips a cancelled order', async () => {
    const { variantId } = await seedVariant(prisma);
    carrier.busyUntil = new Date(Date.now() + 5 * MINUTE);
    const id = await place(variantId);
    await http().patch(`/orders/${id}/status`).send({ status: 'cancelled' }).expect(200);
    await makeDue(id);
    carrier.busyUntil = null;

    expect(await shipments.sweep()).toBe(0);
    expect(carrier.parcels).toHaveLength(0);
  });

  it('lets the admin retry before the retry time', async () => {
    const { variantId } = await seedVariant(prisma);
    carrier.busyUntil = new Date(Date.now() + 5 * MINUTE);
    const id = await place(variantId);
    carrier.busyUntil = null;

    const retried = await http().post(`/orders/${id}/shipment`).expect(201);
    expect(retried.body).toMatchObject({ shipmentStatus: 'created' });
    expect((await orderRow(id)).shipmentRetryAt).toBeNull();
  });
});
