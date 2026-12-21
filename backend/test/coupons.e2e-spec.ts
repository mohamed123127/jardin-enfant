import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { issueCoupon } from '../src/coupons/coupon-lifecycle.js';
import { OrderTrackingService } from '../src/orders/order-tracking.service.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import type { FakeDeliveryCarrier } from './fake-delivery-carrier.js';
import type { FakeAdminMailer, FakePurchaseReporter } from './fake-notifications.js';
import { createTestApp, enableCouponEarning, resetDatabase, seedVariant, validOrder } from './helpers.js';

describe('Coupons (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let carrier: FakeDeliveryCarrier;
  let mailer: FakeAdminMailer;
  let reporter: FakePurchaseReporter;
  let phone = 0;
  const http = () => request(app.getHttpServer());
  const anonymous = () => ({
    get: (url: string) => http().get(url).set('x-test-anonymous', '1'),
    post: (url: string) => http().post(url).set('x-test-anonymous', '1'),
    patch: (url: string) => http().patch(url).set('x-test-anonymous', '1'),
  });

  beforeAll(async () => {
    ({ app, prisma, carrier, mailer, reporter } = await createTestApp());
    await prisma.wilaya.update({ where: { id: 16 }, data: { homeFee: 600, deskFee: 400 } });
    await prisma.wilaya.update({ where: { id: 31 }, data: { homeFee: 700, deskFee: 0 } });
    carrier.desks.set(16, [{ id: 'D16', name: 'Bureau Alger Centre', address: null, phone: null }]);
  });
  afterAll(async () => {
    await prisma.wilaya.updateMany({ where: { id: { in: [16, 31] } }, data: { homeFee: 0, deskFee: 0 } });
    await app.close();
  });
  beforeEach(async () => {
    carrier.reset();
    mailer.sent = [];
    reporter.reported = [];
    await resetDatabase(prisma);
    await enableCouponEarning(prisma);
  });

  /** Each order comes from its own phone number, so the daily cap never gets in the way. */
  const body = (variantId: number, quantity = 1, extra: object = {}) => ({
    ...validOrder(variantId, quantity),
    phone: `0550${String(++phone).padStart(6, '0')}`,
    ...extra,
  });
  const place = async (variantId: number, quantity = 1, extra: object = {}) =>
    (await anonymous().post('/orders').send(body(variantId, quantity, extra)).expect(201)).body;
  const adminOrder = async (id: number) => (await http().get(`/orders/${id}`).expect(200)).body;
  const earned = async (orderId: number) => (await adminOrder(orderId)).earnedCoupon;
  const move = async (id: number, ...statuses: string[]) => {
    for (const status of statuses) {
      await http().patch(`/orders/${id}/status`).send({ status }).expect(200);
    }
  };
  const deliver = (id: number) => move(id, 'confirmed', 'shipped', 'delivered');
  const check = async (code: string) =>
    (await anonymous().post('/coupons/check').send({ code }).expect(200)).body;
  const byHand = async (value: number) =>
    (await http().post('/coupons').send({ value }).expect(201)).body;
  const stockOf = async (variantId: number) =>
    (await prisma.variant.findUniqueOrThrow({ where: { id: variantId } })).stock;
  const yearsAfter = (iso: string) => {
    const date = new Date(iso);
    date.setUTCFullYear(date.getUTCFullYear() + 1);
    return date.toISOString();
  };

  describe('earning switch', () => {
    const switchOff = () => prisma.setting.update({ where: { id: 1 }, data: { couponsEarning: false } });

    it('gives nothing on delivery while off, and leaves coupons already made working', async () => {
      const { variantId } = await seedVariant(prisma, { stock: 10, sellingPrice: 2000 });
      const first = await place(variantId, 2);
      await deliver(first.id);
      const { code } = await earned(first.id);
      await switchOff();
      const second = await place(variantId, 2);
      await deliver(second.id);
      expect(await earned(second.id)).toBeNull();
      expect(await check(code)).toMatchObject({ valid: true });
    });

    it('gives nothing on the parcel path while off', async () => {
      const { variantId } = await seedVariant(prisma, { stock: 10, sellingPrice: 2000 });
      await switchOff();
      const order = await place(variantId, 2);
      await http().patch(`/orders/${order.id}/status`).send({ status: 'confirmed' }).expect(200);
      expect(await earned(order.id)).toBeNull();
      expect(await prisma.coupon.count()).toBe(0);
    });

    it('does not touch hand-made coupons or spending while off', async () => {
      const { variantId } = await seedVariant(prisma, { stock: 10, sellingPrice: 2000 });
      await switchOff();
      const coupon = await byHand(500);
      const order = await place(variantId, 1, { couponCode: coupon.code });
      expect(order.discount).toBe(500);
    });

    it('gives coupons again once it is turned back on', async () => {
      const { variantId } = await seedVariant(prisma, { stock: 10, sellingPrice: 2000 });
      await switchOff();
      await http().patch('/settings').send({ couponsEarning: true }).expect(200);
      const order = await place(variantId, 2);
      await deliver(order.id);
      expect(await earned(order.id)).toMatchObject({ status: 'active' });
    });
  });

  describe('earning', () => {
    it('goes by pieces and leaves promo pieces out, as they were at order time', async () => {
      const full = await seedVariant(prisma, { name: 'Full' });
      const promo = await seedVariant(prisma, { name: 'Promo' });
      await prisma.product.update({ where: { id: promo.productId }, data: { oldPrice: 3000 } });
      carrier.failingCreate = true;
      const order = await place(full.variantId, 2, {
        items: [
          { variantId: full.variantId, quantity: 2 },
          { variantId: promo.variantId, quantity: 3 },
        ],
      });
      // The promo ends before the coupon is made: the order still counts it.
      await prisma.product.update({ where: { id: promo.productId }, data: { oldPrice: null } });
      await deliver(order.id);
      expect(await earned(order.id)).toMatchObject({ value: 700 });
    });

    it('gives nothing for an order of promo pieces only', async () => {
      const { variantId, productId } = await seedVariant(prisma);
      await prisma.product.update({ where: { id: productId }, data: { oldPrice: 3000 } });
      const order = await place(variantId, 2);
      await deliver(order.id);
      expect(await earned(order.id)).toBeNull();
    });

    it('gives nothing to an order that used a coupon', async () => {
      const { variantId } = await seedVariant(prisma);
      const { code } = await byHand(400);
      const order = await place(variantId, 3, { couponCode: code });
      await deliver(order.id);
      expect(await earned(order.id)).toBeNull();
      expect(await prisma.coupon.count()).toBe(1);
    });

    it('makes the code with the parcel, and only the admin sees it', async () => {
      const { variantId } = await seedVariant(prisma);
      const sent = body(variantId, 2);
      const first = await anonymous().post('/orders').send(sent).expect(201);
      const coupon = await earned(first.body.id);
      expect(coupon).toEqual({
        code: expect.stringMatching(/^[2-9A-HJ-NP-Z]{6}$/),
        value: 700,
        status: 'waiting',
      });

      const replay = await anonymous().post('/orders').send(sent).expect(201);
      const tracked = await anonymous().get(`/orders/track/${first.body.publicId}`).expect(200);
      for (const response of [first, replay, tracked]) {
        expect(JSON.stringify(response.body)).not.toContain(coupon.code);
        expect(response.body).not.toHaveProperty('earnedCoupon');
      }
    });
  });

  describe('issuing once', () => {
    it('waits for the parcel, and a retried parcel makes one coupon', async () => {
      const { variantId } = await seedVariant(prisma);
      carrier.failingCreate = true;
      const order = await place(variantId);
      expect(await prisma.coupon.count()).toBe(0);

      carrier.failingCreate = false;
      await Promise.all([
        http().post(`/orders/${order.id}/shipment`),
        http().post(`/orders/${order.id}/shipment`),
      ]);
      expect(await prisma.coupon.count()).toBe(1);
      const { code } = await earned(order.id);
      await deliver(order.id);
      expect(await prisma.coupon.count()).toBe(1);
      expect(await earned(order.id)).toMatchObject({ code, status: 'active' });
    });

    it('makes the coupon when the parcel is adopted from the carrier', async () => {
      const { variantId } = await seedVariant(prisma);
      carrier.failingCreate = true;
      const order = await place(variantId);
      carrier.failingCreate = false;
      carrier.parcels.push({
        orderId: String(order.id),
        trackingNumber: 'ECOM-LOST',
      } as (typeof carrier.parcels)[number]);
      await http().post(`/orders/${order.id}/shipment`).expect(201);
      expect(await earned(order.id)).toMatchObject({ value: 400 });
    });

    it('makes it active at delivery when the order never had a parcel', async () => {
      const { variantId } = await seedVariant(prisma);
      carrier.failingCreate = true;
      const order = await place(variantId);
      await deliver(order.id);
      expect(await earned(order.id)).toMatchObject({ value: 400, status: 'active' });
    });

    it('stays one under concurrent calls, and is never made for a cancelled order', async () => {
      const { variantId } = await seedVariant(prisma);
      carrier.failingCreate = true;
      const kept = await place(variantId);
      const cancelled = await place(variantId);
      await move(cancelled.id, 'cancelled');
      const issue = (id: number) => prisma.$transaction((tx) => issueCoupon(tx, id));
      await Promise.all([issue(kept.id), issue(kept.id), issue(kept.id), issue(cancelled.id)]);
      expect(await prisma.coupon.findMany()).toEqual([
        expect.objectContaining({ earnedOrderId: kept.id }),
      ]);
    });
  });

  describe('using', () => {
    it('works only after the delivery, for one year', async () => {
      const { variantId } = await seedVariant(prisma, { stock: 10 });
      const first = await place(variantId);
      const { code } = await earned(first.id);
      expect(await check(code)).toEqual({ valid: false });
      const early = await anonymous()
        .post('/orders')
        .send(body(variantId, 1, { couponCode: code }))
        .expect(400);
      expect(early.body.errors).toEqual([{ path: 'couponCode', message: 'This coupon is not valid' }]);
      expect(await stockOf(variantId)).toBe(9);

      await deliver(first.id);
      expect(await check(code)).toEqual({ valid: true, value: 400 });
      const { deliveredAt } = await adminOrder(first.id);
      const row = await prisma.coupon.findUniqueOrThrow({ where: { code } });
      expect(row.expiresAt!.toISOString()).toBe(yearsAfter(deliveredAt));

      await prisma.coupon.update({ where: { code }, data: { expiresAt: new Date(Date.now() - 1000) } });
      expect(await check(code)).toEqual({ valid: false });
      await anonymous().post('/orders').send(body(variantId, 1, { couponCode: code })).expect(400);
    });

    it('lets anyone who has the code use it once, typed any way', async () => {
      const { variantId } = await seedVariant(prisma, { sellingPrice: 2000 });
      const first = await place(variantId);
      const { code } = await earned(first.id);
      await deliver(first.id);

      const typed = `  ${code.toLowerCase()} `;
      expect(await check(typed)).toEqual({ valid: true, value: 400 });
      const second = await place(variantId, 1, { couponCode: typed });
      expect(second).toMatchObject({
        subtotal: 2000,
        discount: 400,
        couponCode: code,
        deliveryFee: 600,
        total: 2200,
      });
      expect(carrier.parcels.at(-1)!.price).toBe(2200);
      expect(mailer.sent.at(-1)!.total_price).toBe('2 200 DA');
      expect(reporter.reported.at(-1)!.total).toBe(2200);
      const tracked = await anonymous().get(`/orders/track/${second.publicId}`).expect(200);
      expect(tracked.body).toMatchObject({ discount: 400, total: 2200 });

      expect(await check(code)).toEqual({ valid: false });
      await anonymous().post('/orders').send(body(variantId, 1, { couponCode: code })).expect(400);
    });

    it('loses what is above the price of the clothes and never pays the delivery', async () => {
      const { variantId } = await seedVariant(prisma, { sellingPrice: 900 });
      const { code } = await byHand(5000);
      const order = await place(variantId, 1, { couponCode: code });
      expect(order).toMatchObject({ subtotal: 900, discount: 900, deliveryFee: 600, total: 600 });
      expect(await check(code)).toEqual({ valid: false });
    });

    it('refuses an unknown code without taking stock', async () => {
      const { variantId } = await seedVariant(prisma, { stock: 5 });
      await anonymous().post('/orders').send(body(variantId, 1, { couponCode: 'NOSUCH' })).expect(400);
      expect(await stockOf(variantId)).toBe(5);
      expect(await prisma.order.count()).toBe(0);
    });

    it('pays for one of two orders sent at the same time, and the other takes no stock', async () => {
      const { variantId } = await seedVariant(prisma, { stock: 5 });
      const { code } = await byHand(400);
      const results = await Promise.all([
        anonymous().post('/orders').send(body(variantId, 1, { couponCode: code })),
        anonymous().post('/orders').send(body(variantId, 1, { couponCode: code })),
      ]);
      expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([201, 400]);
      expect(await stockOf(variantId)).toBe(4);
      expect(await prisma.order.count()).toBe(1);
    });

    it('gives the first order back when the same checkout is sent again', async () => {
      const { variantId } = await seedVariant(prisma, { stock: 5 });
      const { code } = await byHand(400);
      const sent = body(variantId, 1, { couponCode: code });
      const [a, b] = await Promise.all([
        anonymous().post('/orders').send(sent),
        anonymous().post('/orders').send(sent),
      ]);
      const later = await anonymous().post('/orders').send(sent).expect(201);
      expect([a.status, b.status]).toEqual([201, 201]);
      expect(new Set([a.body.id, b.body.id, later.body.id]).size).toBe(1);
      expect(later.body.discount).toBe(400);
      expect(await stockOf(variantId)).toBe(4);
    });
  });

  describe('cancelled and returned orders', () => {
    it.each([
      ['cancelled', ['cancelled']],
      ['returned', ['confirmed', 'shipped', 'returned']],
      ['returned after delivery', ['confirmed', 'shipped', 'delivered', 'returned']],
    ])('disable the coupon the order earned: %s', async (_name, path) => {
      const { variantId } = await seedVariant(prisma);
      const order = await place(variantId);
      await move(order.id, ...path);
      const coupon = await earned(order.id);
      expect(coupon.status).toBe('disabled');
      expect(await check(coupon.code)).toEqual({ valid: false });
    });

    it.each([
      ['cancelled', ['cancelled']],
      ['returned', ['confirmed', 'shipped', 'returned']],
    ])('disable the coupon the order used until the admin activates it: %s', async (_name, path) => {
      const { variantId } = await seedVariant(prisma);
      const coupon = await byHand(400);
      const order = await place(variantId, 1, { couponCode: coupon.code });
      await move(order.id, ...path);
      expect(await check(coupon.code)).toEqual({ valid: false });
      const list = await http().get('/coupons').expect(200);
      expect(list.body.data[0]).toMatchObject({ status: 'disabled', redeemedOrderId: order.id });

      const enabled = await http().patch(`/coupons/${coupon.id}`).send({ enabled: true }).expect(200);
      expect(enabled.body).toMatchObject({ status: 'active', redeemedOrderId: null });
      expect(await place(variantId, 1, { couponCode: coupon.code })).toMatchObject({ discount: 400 });
    });
  });

  describe('the admin', () => {
    it('creates a coupon that works at once, for a year or until a chosen day', async () => {
      const coupon = await byHand(1500);
      expect(coupon).toMatchObject({ value: 1500, status: 'active', earnedOrderId: null });
      expect(coupon.expiresAt).toBe(yearsAfter(coupon.createdAt).slice(0, 10) + coupon.expiresAt.slice(10));
      expect(await check(coupon.code)).toEqual({ valid: true, value: 1500 });

      const dated = await http().post('/coupons').send({ value: 500, expiresOn: '2099-03-01' }).expect(201);
      // The end of that day in Algeria.
      expect(dated.body.expiresAt).toBe('2099-03-01T22:59:59.999Z');
      await http().post('/coupons').send({ value: 500, expiresOn: '2020-01-01' }).expect(400);
      await http().post('/coupons').send({ value: 0 }).expect(400);
    });

    it('deactivates and activates a coupon, but not a used one', async () => {
      const { variantId } = await seedVariant(prisma);
      const coupon = await byHand(400);
      const off = await http().patch(`/coupons/${coupon.id}`).send({ enabled: false }).expect(200);
      expect(off.body.status).toBe('disabled');
      expect(await check(coupon.code)).toEqual({ valid: false });
      await http().patch(`/coupons/${coupon.id}`).send({ enabled: true }).expect(200);
      expect(await check(coupon.code)).toEqual({ valid: true, value: 400 });

      await place(variantId, 1, { couponCode: coupon.code });
      await http().patch(`/coupons/${coupon.id}`).send({ enabled: false }).expect(400);
      await http().patch('/coupons/999').send({ enabled: false }).expect(404);
    });

    it('keeps a waiting coupon waiting, and starts one whose order will never arrive', async () => {
      const { variantId } = await seedVariant(prisma);
      const waiting = await place(variantId);
      const cancelled = await place(variantId);
      await move(cancelled.id, 'cancelled');
      const toggle = async (orderId: number) => {
        const row = await prisma.coupon.findUniqueOrThrow({ where: { earnedOrderId: orderId } });
        await http().patch(`/coupons/${row.id}`).send({ enabled: false }).expect(200);
        return (await http().patch(`/coupons/${row.id}`).send({ enabled: true }).expect(200)).body.status;
      };
      expect(await toggle(waiting.id)).toBe('waiting');
      expect(await toggle(cancelled.id)).toBe('active');
    });

    it('lists coupons by page, searches by code and totals used and remaining', async () => {
      const { variantId } = await seedVariant(prisma);
      await place(variantId, 2); // waiting, 700
      const spent = await byHand(1000);
      await place(variantId, 1, { couponCode: spent.code });
      const active = await byHand(300);
      const off = await byHand(9000);
      await http().patch(`/coupons/${off.id}`).send({ enabled: false }).expect(200);
      const old = await byHand(8000);
      await prisma.coupon.update({ where: { id: old.id }, data: { expiresAt: new Date(0) } });

      const page = await http().get('/coupons?pageSize=2').expect(200);
      expect(page.body.meta).toMatchObject({ total: 5, totalPages: 3 });
      const found = await http().get(`/coupons?search=${active.code.toLowerCase()}`).expect(200);
      expect(found.body.data.map((c: { code: string }) => c.code)).toEqual([active.code]);
      const stats = await http().get('/coupons/stats').expect(200);
      expect(stats.body).toEqual({
        used: { count: 1, total: 1000 },
        remaining: { count: 2, total: 1000 },
        waiting: { count: 1, total: 700 },
      });
    });

    it('is the only one who can list, create or change coupons', async () => {
      await anonymous().get('/coupons').expect(403);
      await anonymous().get('/coupons/stats').expect(403);
      await anonymous().post('/coupons').send({ value: 400 }).expect(403);
      await anonymous().patch('/coupons/1').send({ enabled: false }).expect(403);
    });
  });

  describe('the delivery fee', () => {
    it('is free at the stop desk and only the difference at home from 10 000 DA paid', async () => {
      const { variantId } = await seedVariant(prisma, { sellingPrice: 10_000 });
      expect(await place(variantId)).toMatchObject({ deliveryFee: 200, total: 10_200 });
      const { address: _address, ...desk } = body(variantId, 1, { deliveryType: 'desk', stopDeskId: 'D16' });
      const res = await anonymous().post('/orders').send(desk).expect(201);
      expect(res.body).toMatchObject({ deliveryFee: 0, total: 10_000 });
    });

    it('is half the home fee in a wilaya without a stop desk price', async () => {
      const { variantId } = await seedVariant(prisma, { sellingPrice: 10_000 });
      expect(await place(variantId, 1, { wilayaId: 31 })).toMatchObject({ deliveryFee: 350, total: 10_350 });
    });

    it('is the normal fee when the coupon brings the order under 10 000 DA', async () => {
      const { variantId } = await seedVariant(prisma, { sellingPrice: 10_000 });
      const { code } = await byHand(400);
      expect(await place(variantId, 1, { couponCode: code })).toMatchObject({
        discount: 400,
        deliveryFee: 600,
        total: 10_200,
      });
    });
  });

  describe('following the parcel', () => {
    const sync = () => app.get(OrderTrackingService).sync();
    const carrierSays = (order: { trackingNumber: string }, ...statuses: string[]) =>
      carrier.history.set(
        order.trackingNumber,
        statuses.map((status, i) => ({ status, label: status, at: `2026-12-0${i + 1}T10:00:00Z` })),
      );
    const statusOf = async (id: number) => (await adminOrder(id)).status;
    const finance = async () => (await http().get('/finance/summary').expect(200)).body;

    it('ships, then delivers, with money and coupon following', async () => {
      const { variantId } = await seedVariant(prisma, { sellingPrice: 2000, purchasePrice: 1200 });
      const { code } = await byHand(400);
      const withCoupon = await place(variantId, 1, { couponCode: code });
      const order = await place(variantId);

      carrierSays(order, 'pending', 'in_transit');
      await sync();
      expect(await statusOf(order.id)).toBe('shipped');
      expect(await earned(order.id)).toMatchObject({ status: 'waiting' });

      carrierSays(order, 'in_transit', 'delivered', 'unknown');
      // Straight from pending: every step in between is taken.
      carrierSays(withCoupon, 'delivered');
      await sync();
      expect(await adminOrder(order.id)).toMatchObject({ status: 'delivered', deliveredAt: expect.any(String) });
      expect(await statusOf(withCoupon.id)).toBe('delivered');
      expect(await earned(order.id)).toMatchObject({ status: 'active' });
      // 2000 + 2000 - 400 of coupon.
      expect(await finance()).toMatchObject({ deliveredOrders: 2, revenue: 3600 });
    });

    it('returns an order: the stock comes back and its coupon is disabled', async () => {
      const { variantId } = await seedVariant(prisma, { stock: 5 });
      const order = await place(variantId, 2);
      carrierSays(order, 'in_transit', 'returned');
      await sync();
      expect(await statusOf(order.id)).toBe('returned');
      expect(await stockOf(variantId)).toBe(5);
      expect(await earned(order.id)).toMatchObject({ status: 'disabled' });
    });

    it('never cancels, and leaves an order the carrier says nothing new about', async () => {
      const { variantId } = await seedVariant(prisma, { stock: 5 });
      const cancelled = await place(variantId);
      const preparing = await place(variantId);
      const silent = await place(variantId);
      carrierSays(cancelled, 'cancelled');
      carrierSays(preparing, 'pending', 'created');
      await sync();
      for (const { id } of [cancelled, preparing, silent]) expect(await statusOf(id)).toBe('pending');
      expect(await stockOf(variantId)).toBe(2);
    });

    it('goes on after a parcel that cannot be tracked', async () => {
      const { variantId } = await seedVariant(prisma);
      const broken = await place(variantId);
      const fine = await place(variantId);
      carrier.untrackable.add(broken.trackingNumber);
      carrierSays(fine, 'in_transit');
      await sync();
      expect(await statusOf(broken.id)).toBe('pending');
      expect(await statusOf(fine.id)).toBe('shipped');
    });

    it('checks the parcels left out of a batch on the next round', async () => {
      const { variantId } = await seedVariant(prisma, { stock: 30 });
      const orders = [];
      for (let i = 0; i < 21; i++) orders.push(await place(variantId));
      await sync();
      const unchecked = () => prisma.order.findMany({ where: { trackingCheckedAt: null } });
      expect((await unchecked()).map((o) => o.id)).toEqual([orders[20].id]);
      carrierSays(orders[20], 'in_transit');
      await sync();
      expect(await statusOf(orders[20].id)).toBe('shipped');
    });
  });
});
