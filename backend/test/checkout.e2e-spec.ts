import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { FakeDeliveryCarrier } from './fake-delivery-carrier.js';
import type { FakeAdminMailer, FakePurchaseReporter } from './fake-notifications.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, resetDatabase, seedVariant, validOrder } from './helpers.js';

describe('Checkout (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let carrier: FakeDeliveryCarrier;
  let mailer: FakeAdminMailer;
  let reporter: FakePurchaseReporter;
  const http = () => request(app.getHttpServer());
  const anonymous = () => ({
    get: (url: string) => http().get(url).set('x-test-anonymous', '1'),
    post: (url: string) => http().post(url).set('x-test-anonymous', '1'),
  });
  const stockOf = async (variantId: number) =>
    (await prisma.variant.findUniqueOrThrow({ where: { id: variantId } })).stock;

  beforeAll(async () => {
    ({ app, prisma, carrier, mailer, reporter } = await createTestApp());
    await prisma.wilaya.update({ where: { id: 16 }, data: { homeFee: 600, deskFee: 400 } });
    await prisma.wilaya.update({ where: { id: 69 }, data: { homeFee: 0, deskFee: 0 } });
    carrier.desks.set(16, [{ id: 'D16', name: 'Bureau Alger Centre', address: '1 rue Didouche', phone: null }]);
  });
  afterAll(async () => {
    await prisma.wilaya.update({ where: { id: 16 }, data: { homeFee: 0, deskFee: 0 } });
    await app.close();
  });
  beforeEach(async () => {
    carrier.reset();
    mailer.sent = [];
    mailer.failing = false;
    reporter.reported = [];
    reporter.failing = false;
    await resetDatabase(prisma);
  });

  describe('the parcel', () => {
    it('takes the stock and returns the order with its tracking number', async () => {
      const { variantId } = await seedVariant(prisma, { stock: 5 });
      const res = await anonymous().post('/orders').send(validOrder(variantId, 2)).expect(201);

      expect(res.body).toMatchObject({
        publicId: expect.any(String),
        shipmentStatus: 'created',
        trackingNumber: 'ECOM-1000',
      });
      expect(res.body.items[0]).not.toHaveProperty('unitCost');
      expect(await stockOf(variantId)).toBe(3);
      expect(carrier.parcels).toHaveLength(1);
      expect(carrier.parcels[0]).toMatchObject({
        orderId: String(res.body.id),
        recipientName: 'Amina Benali',
        phone: '0550123456',
        wilayaId: 16,
        communeName: 'Bab Ezzouar',
        address: '12 rue des Oliviers',
        price: 4600,
        items: [{ name: 'Ensemble', quantity: 2 }],
      });
      expect(carrier.parcels[0]).not.toHaveProperty('stopDeskId');
    });

    it('sends a stop desk parcel with the desk code and its name as the address', async () => {
      const { variantId } = await seedVariant(prisma);
      const { address: _address, ...rest } = validOrder(variantId);
      const res = await anonymous()
        .post('/orders')
        .send({ ...rest, deliveryType: 'desk', stopDeskId: 'D16', note: 'Appeler avant' })
        .expect(201);
      expect(res.body).toMatchObject({ stopDeskId: 'D16', stopDeskName: 'Bureau Alger Centre' });
      expect(carrier.parcels[0]).toMatchObject({
        stopDeskId: 'D16',
        address: 'Bureau Alger Centre',
        remark: 'Appeler avant',
      });
    });

    it('still answers 201 when the carrier is down, then a retry creates the parcel', async () => {
      const { variantId } = await seedVariant(prisma);
      carrier.failingCreate = true;
      const res = await anonymous().post('/orders').send(validOrder(variantId)).expect(201);
      expect(res.body).toMatchObject({ shipmentStatus: 'failed', trackingNumber: null });
      expect(await prisma.order.findUniqueOrThrow({ where: { id: res.body.id } })).toMatchObject({
        shipmentError: expect.stringContaining('refused'),
      });
      expect(mailer.sent).toHaveLength(1);
      expect(mailer.sent[0]!.tracking_number).toBe('');

      carrier.failingCreate = false;
      const retried = await http().post(`/orders/${res.body.id}/shipment`).expect(201);
      expect(retried.body).toMatchObject({ shipmentStatus: 'created', trackingNumber: 'ECOM-1000' });
      expect(carrier.parcels).toHaveLength(1);
    });

    it('adopts the parcel the carrier already has instead of creating a second one', async () => {
      const { variantId } = await seedVariant(prisma);
      carrier.failingCreate = true;
      const res = await anonymous().post('/orders').send(validOrder(variantId)).expect(201);
      carrier.failingCreate = false;
      // The carrier created it, but we never saved the answer.
      carrier.parcels.push({
        orderId: String(res.body.id),
        trackingNumber: 'ECOM-LOST',
      } as (typeof carrier.parcels)[number]);

      const retried = await http().post(`/orders/${res.body.id}/shipment`).expect(201);
      expect(retried.body).toMatchObject({ shipmentStatus: 'created', trackingNumber: 'ECOM-LOST' });
      expect(carrier.parcels).toHaveLength(1);
    });

    it('takes over a stale claim and reconciles it to the existing parcel', async () => {
      const { variantId } = await seedVariant(prisma);
      carrier.failingCreate = true;
      const res = await anonymous().post('/orders').send(validOrder(variantId)).expect(201);
      carrier.failingCreate = false;
      carrier.parcels.push({
        orderId: String(res.body.id),
        trackingNumber: 'ECOM-EXISTING',
      } as (typeof carrier.parcels)[number]);
      await prisma.order.update({
        where: { id: res.body.id },
        data: { shipmentStatus: 'creating', shipmentClaimedAt: new Date(Date.now() - 3 * 60_000) },
      });

      const retried = await http().post(`/orders/${res.body.id}/shipment`).expect(201);
      expect(retried.body).toMatchObject({ shipmentStatus: 'created', trackingNumber: 'ECOM-EXISTING' });
      expect(carrier.parcels).toHaveLength(1);
    });

    it('leaves a fresh claim and a created parcel alone', async () => {
      const { variantId } = await seedVariant(prisma);
      const res = await anonymous().post('/orders').send(validOrder(variantId)).expect(201);
      await http().post(`/orders/${res.body.id}/shipment`).expect(409);

      await prisma.order.update({
        where: { id: res.body.id },
        data: { shipmentStatus: 'creating', shipmentClaimedAt: new Date(), trackingNumber: null },
      });
      await http().post(`/orders/${res.body.id}/shipment`).expect(409);
      expect(carrier.parcels).toHaveLength(1);
      await http().post('/orders/999/shipment').expect(404);
    });

    it('makes one parcel when two retries run at the same time', async () => {
      const { variantId } = await seedVariant(prisma);
      carrier.failingCreate = true;
      const res = await anonymous().post('/orders').send(validOrder(variantId)).expect(201);
      carrier.failingCreate = false;

      const results = await Promise.all([
        http().post(`/orders/${res.body.id}/shipment`),
        http().post(`/orders/${res.body.id}/shipment`),
      ]);
      // The slower one either finds the parcel created (201) or the claim taken (409).
      for (const result of results) expect([201, 409]).toContain(result.status);
      expect(carrier.parcels).toHaveLength(1);
      expect((await prisma.order.findUniqueOrThrow({ where: { id: res.body.id } })).shipmentStatus).toBe('created');
    });

    it('is for the admin only', async () => {
      await anonymous().post('/orders/1/shipment').expect(403);
    });

    it('cancels the parcel when the order is cancelled', async () => {
      const { variantId } = await seedVariant(prisma);
      const res = await anonymous().post('/orders').send(validOrder(variantId)).expect(201);
      await http().patch(`/orders/${res.body.id}/status`).send({ status: 'cancelled' }).expect(200);
      expect(carrier.cancelled).toEqual(['ECOM-1000']);
    });

    it('cancels the order even when the carrier refuses to cancel the parcel', async () => {
      const { variantId } = await seedVariant(prisma, { stock: 3 });
      const res = await anonymous().post('/orders').send(validOrder(variantId)).expect(201);
      carrier.failing = true;
      const done = await http().patch(`/orders/${res.body.id}/status`).send({ status: 'cancelled' }).expect(200);
      expect(done.body.status).toBe('cancelled');
      expect(await stockOf(variantId)).toBe(3);
    });

    it('does not retry a parcel for a cancelled order', async () => {
      const { variantId } = await seedVariant(prisma);
      carrier.failingCreate = true;
      const res = await anonymous().post('/orders').send(validOrder(variantId)).expect(201);
      await http().patch(`/orders/${res.body.id}/status`).send({ status: 'cancelled' }).expect(200);
      await http().post(`/orders/${res.body.id}/shipment`).expect(400);
    });
  });

  describe('sending the same checkout twice', () => {
    it('gives one order and one stock decrement', async () => {
      const { variantId } = await seedVariant(prisma, { stock: 5 });
      const body = validOrder(variantId, 2);
      const first = await anonymous().post('/orders').send(body).expect(201);
      const second = await anonymous().post('/orders').send(body).expect(201);

      expect(second.body).toEqual(first.body);
      expect(await prisma.order.count()).toBe(1);
      expect(await stockOf(variantId)).toBe(3);
      expect(carrier.parcels).toHaveLength(1);
      expect(mailer.sent).toHaveLength(1);
      expect(reporter.reported).toHaveLength(1);
    });

    it('gives one order when both requests arrive at once, even for the last unit', async () => {
      const { variantId } = await seedVariant(prisma, { stock: 1 });
      const body = validOrder(variantId, 1);
      const results = await Promise.all([
        anonymous().post('/orders').send(body),
        anonymous().post('/orders').send(body),
      ]);
      expect(results.map((r) => r.status)).toEqual([201, 201]);
      expect(results[0]!.body.id).toBe(results[1]!.body.id);
      expect(await prisma.order.count()).toBe(1);
      expect(await stockOf(variantId)).toBe(0);
      expect(carrier.parcels).toHaveLength(1);
    });

    it('needs a requestId', async () => {
      const { variantId } = await seedVariant(prisma);
      const { requestId: _requestId, ...body } = validOrder(variantId);
      await anonymous().post('/orders').send(body).expect(400);
      await anonymous().post('/orders').send({ ...body, requestId: 'not-a-uuid' }).expect(400);
    });
  });

  describe('two customers, one last unit', () => {
    it('gives one 201 and one 409', async () => {
      const { variantId } = await seedVariant(prisma, { stock: 1 });
      const results = await Promise.all([
        anonymous().post('/orders').send(validOrder(variantId, 1)),
        anonymous().post('/orders').send(validOrder(variantId, 1)),
      ]);
      expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([201, 409]);
      expect(await stockOf(variantId)).toBe(0);
      expect(await prisma.order.count()).toBe(1);
      expect(carrier.parcels).toHaveLength(1);
    });
  });

  describe('the delivery fee', () => {
    it('charges home delivery only the difference with the stop desk from 10 000 DA of items', async () => {
      const exactly = await seedVariant(prisma, { sellingPrice: 5000, name: 'A' });
      const res = await anonymous().post('/orders').send(validOrder(exactly.variantId, 2)).expect(201);
      expect(res.body).toMatchObject({ subtotal: 10000, deliveryFee: 200, total: 10200 });
      expect(carrier.parcels[0]!.price).toBe(10200);

      const under = await seedVariant(prisma, { sellingPrice: 9999, name: 'B' });
      const paid = await anonymous().post('/orders').send(validOrder(under.variantId, 1)).expect(201);
      expect(paid.body).toMatchObject({ subtotal: 9999, deliveryFee: 600, total: 10599 });
    });

    it('refuses a mode with no fee set', async () => {
      const { variantId } = await seedVariant(prisma);
      const res = await anonymous()
        .post('/orders')
        .send({ ...validOrder(variantId), wilayaId: 69 })
        .expect(400);
      expect(res.body.errors[0].path).toBe('deliveryType');
      expect(await stockOf(variantId)).toBe(5);
    });
  });

  describe('the stop desk', () => {
    it('is required for a stop desk delivery', async () => {
      const { variantId } = await seedVariant(prisma);
      const { address: _address, ...rest } = validOrder(variantId);
      const res = await anonymous().post('/orders').send({ ...rest, deliveryType: 'desk' }).expect(400);
      expect(res.body.errors[0].path).toBe('stopDeskId');
    });

    it('must be one of the desks of the wilaya', async () => {
      const { variantId } = await seedVariant(prisma);
      const { address: _address, ...rest } = validOrder(variantId);
      const res = await anonymous()
        .post('/orders')
        .send({ ...rest, deliveryType: 'desk', stopDeskId: 'NOPE' })
        .expect(400);
      expect(res.body.errors[0].path).toBe('stopDeskId');
      expect(await stockOf(variantId)).toBe(5);
    });
  });

  describe('the other side effects', () => {
    it('emails the admin with the tracking number and reports the Purchase to Meta', async () => {
      const { variantId, productId } = await seedVariant(prisma);
      const body = {
        ...validOrder(variantId, 2),
        tracking: { fbp: 'fb.1', clientIp: '1.2.3.4', userAgent: 'UA', sourceUrl: 'https://shop.test/checkout' },
      };
      const res = await anonymous().post('/orders').send(body).expect(201);

      expect(mailer.sent).toHaveLength(1);
      expect(mailer.sent[0]).toMatchObject({
        order_id: String(res.body.id),
        customer_name: 'Amina Benali',
        wilaya_name: 'Alger',
        tracking_number: 'ECOM-1000',
        total_price: '4 600 DA',
      });
      expect(reporter.reported).toHaveLength(1);
      expect(reporter.reported[0]).toMatchObject({
        id: res.body.id,
        total: 4600,
        wilayaName: 'Alger',
        items: [{ productId, quantity: 2, unitPrice: 2000 }],
        tracking: body.tracking,
      });
    });

    it('never fails the order when the email and Meta are down', async () => {
      const { variantId } = await seedVariant(prisma);
      mailer.failing = true;
      reporter.failing = true;
      const res = await anonymous().post('/orders').send(validOrder(variantId)).expect(201);
      expect(res.body.shipmentStatus).toBe('created');
    });
  });

  describe('tracking an order', () => {
    it('shows the order and the carrier events from the public link', async () => {
      const { variantId } = await seedVariant(prisma);
      const placed = await anonymous().post('/orders').send(validOrder(variantId, 2)).expect(201);
      carrier.history.set('ECOM-1000', [
        { status: 'pending', label: 'En Préparation', at: '2026-12-04T09:00:00.000Z' },
        { status: 'in_transit', label: 'En livraison', at: '2026-12-05T09:00:00.000Z' },
      ]);

      const res = await anonymous().get(`/orders/track/${placed.body.publicId}`).expect(200);
      expect(res.body).toMatchObject({
        id: placed.body.id,
        publicId: placed.body.publicId,
        status: 'pending',
        customerName: 'Amina Benali',
        phone: '0550123456',
        wilaya: { id: 16, nameFr: 'Alger', nameAr: 'الجزائر' },
        commune: 'Bab Ezzouar',
        address: '12 rue des Oliviers',
        deliveryType: 'home',
        stopDeskName: null,
        subtotal: 4000,
        deliveryFee: 600,
        total: 4600,
        trackingNumber: 'ECOM-1000',
        events: [
          { status: 'pending', label: 'En Préparation', at: '2026-12-04T09:00:00.000Z' },
          { status: 'in_transit', label: 'En livraison', at: '2026-12-05T09:00:00.000Z' },
        ],
      });
      expect(res.body.items).toEqual([
        { productId: expect.any(Number), productName: 'Ensemble', sizeName: '3 years', colorName: expect.any(String), unitPrice: 2000, oldPrice: null, quantity: 2 },
      ]);
      expect(res.body).not.toHaveProperty('shipmentError');
      expect(res.body.items[0]).not.toHaveProperty('unitCost');
    });

    it('stores a range size as "1-2 years" on the order line', async () => {
      const { variantId } = await seedVariant(prisma);
      const size = await prisma.size.create({
        data: { name: 1, maxName: 2, unitName: 'years', order: 12 },
      });
      await prisma.variant.update({ where: { id: variantId }, data: { sizeId: size.id } });
      const placed = await anonymous().post('/orders').send(validOrder(variantId, 1)).expect(201);
      const res = await anonymous().get(`/orders/track/${placed.body.publicId}`).expect(200);
      expect(res.body.items[0].sizeName).toBe('1-2 years');
    });

    it('has no events when the carrier is down, and none without a parcel', async () => {
      const { variantId } = await seedVariant(prisma);
      const placed = await anonymous().post('/orders').send(validOrder(variantId)).expect(201);
      carrier.failing = true;
      const down = await anonymous().get(`/orders/track/${placed.body.publicId}`).expect(200);
      expect(down.body.events).toEqual([]);

      carrier.failing = false;
      carrier.failingCreate = true;
      const other = await anonymous().post('/orders').send(validOrder(variantId)).expect(201);
      const noParcel = await anonymous().get(`/orders/track/${other.body.publicId}`).expect(200);
      expect(noParcel.body).toMatchObject({ trackingNumber: null, events: [] });
    });

    it('answers 404 for an unknown id', async () => {
      await anonymous().get('/orders/track/00000000-0000-4000-8000-000000000000').expect(404);
      await anonymous().get('/orders/track/nope').expect(404);
    });
  });
});
