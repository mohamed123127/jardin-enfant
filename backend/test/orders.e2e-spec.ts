import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { FakeDeliveryCarrier } from './fake-delivery-carrier.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, resetDatabase, seedVariant, validOrder } from './helpers.js';

describe('Orders (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let carrier: FakeDeliveryCarrier;
  const http = () => request(app.getHttpServer());
  const stockOf = async (variantId: number) =>
    (await prisma.variant.findUniqueOrThrow({ where: { id: variantId } })).stock;

  beforeAll(async () => {
    ({ app, prisma, carrier } = await createTestApp());
    await prisma.wilaya.update({ where: { id: 16 }, data: { homeFee: 600, deskFee: 400 } });
    carrier.desks.set(16, [{ id: 'D16', name: 'Bureau Alger Centre', address: '1 rue Didouche', phone: null }]);
  });
  afterAll(async () => {
    await prisma.wilaya.update({ where: { id: 16 }, data: { homeFee: 0, deskFee: 0 } });
    await app.close();
  });
  beforeEach(async () => {
    carrier.reset();
    await resetDatabase(prisma);
  });

  describe('placing an order', () => {
    it('prices it from the database, adds the wilaya fee and takes the stock', async () => {
      const { variantId } = await seedVariant(prisma, { stock: 5, sellingPrice: 2000, purchasePrice: 1200 });
      const res = await http().post('/orders').send(validOrder(variantId, 2)).expect(201);

      expect(res.body).toMatchObject({
        id: 1,
        status: 'pending',
        customerName: 'Amina Benali',
        phone: '0550123456',
        deliveryType: 'home',
        subtotal: 4000,
        deliveryFee: 600,
        total: 4600,
        wilaya: { id: 16, nameFr: 'Alger' },
      });
      expect(res.body.items).toEqual([
        expect.objectContaining({
          variantId, productName: 'Ensemble', sizeName: '3 years',
          unitPrice: 2000, quantity: 2,
        }),
      ]);
      expect(res.body.items[0]).not.toHaveProperty('unitCost');
      const saved = await http().get(`/orders/${res.body.id}`).expect(200);
      expect(saved.body.items[0]).toMatchObject({ unitCost: 1200 });
      expect(await stockOf(variantId)).toBe(3);
    });

    it('uses the stop desk fee, and needs no address for it', async () => {
      const { variantId } = await seedVariant(prisma);
      const { address: _address, ...rest } = validOrder(variantId);
      const res = await http().post('/orders').send({ ...rest, deliveryType: 'desk', stopDeskId: 'D16' }).expect(201);
      expect(res.body).toMatchObject({ deliveryFee: 400, total: 2400, address: null, stopDeskName: 'Bureau Alger Centre' });
    });

    it('needs an address for home delivery', async () => {
      const { variantId } = await seedVariant(prisma);
      const { address: _address, ...rest } = validOrder(variantId);
      const res = await http().post('/orders').send(rest).expect(400);
      expect(res.body.errors[0].path).toBe('address');
    });

    it('refuses what the carrier cannot take: a name over 60 and an address over 100 characters', async () => {
      const { variantId } = await seedVariant(prisma);
      const longName = await http().post('/orders').send({ ...validOrder(variantId), customerName: 'A'.repeat(61) }).expect(400);
      expect(longName.body.errors[0].path).toBe('customerName');
      const longAddress = await http().post('/orders').send({ ...validOrder(variantId), address: 'B'.repeat(101) }).expect(400);
      expect(longAddress.body.errors[0].path).toBe('address');
      await http().post('/orders').send({ ...validOrder(variantId), customerName: 'A'.repeat(60), address: 'B'.repeat(100) }).expect(201);
    });

    it('refuses an order above 150 000 DA on items, before taking stock', async () => {
      const { variantId } = await seedVariant(prisma, { stock: 5, sellingPrice: 80_000 });
      const res = await http().post('/orders').send(validOrder(variantId, 2)).expect(400);
      expect(res.body.errors[0].path).toBe('items');
      expect(await stockOf(variantId)).toBe(5);
      expect(await prisma.order.count()).toBe(0);
      await http().post('/orders').send(validOrder(variantId, 1)).expect(201);
    });

    it('accepts +213 numbers and refuses bad ones', async () => {
      const { variantId } = await seedVariant(prisma, { stock: 9 });
      const ok = await http().post('/orders').send({ ...validOrder(variantId), phone: '+213 661-23-45-67' }).expect(201);
      expect(ok.body.phone).toBe('0661234567');
      await http().post('/orders').send({ ...validOrder(variantId), phone: '0123456789' }).expect(400);
      await http().post('/orders').send({ ...validOrder(variantId), phone: 'abc' }).expect(400);
    });

    it('ignores a price sent by the browser', async () => {
      const { variantId } = await seedVariant(prisma);
      await http().post('/orders').send({ ...validOrder(variantId), subtotal: 1, total: 1 }).expect(400);
      const bad = validOrder(variantId);
      (bad.items[0] as Record<string, unknown>).unitPrice = 1;
      await http().post('/orders').send(bad).expect(400);
    });

    it('adds up two lines of the same variant', async () => {
      const { variantId } = await seedVariant(prisma, { stock: 5 });
      const order = { ...validOrder(variantId), items: [{ variantId, quantity: 2 }, { variantId, quantity: 1 }] };
      const res = await http().post('/orders').send(order).expect(201);
      expect(res.body.items).toHaveLength(1);
      expect(res.body.items[0].quantity).toBe(3);
      expect(await stockOf(variantId)).toBe(2);
    });

    it('fails with 409 when the stock is short, and changes nothing', async () => {
      const a = await seedVariant(prisma, { stock: 5, name: 'A' });
      const b = await seedVariant(prisma, { stock: 1, name: 'B' });
      const order = {
        ...validOrder(a.variantId),
        items: [{ variantId: a.variantId, quantity: 2 }, { variantId: b.variantId, quantity: 2 }],
      };
      const res = await http().post('/orders').send(order).expect(409);
      expect(res.body.message).toMatch(/Not enough stock for B/);
      expect(await stockOf(a.variantId)).toBe(5);
      expect(await stockOf(b.variantId)).toBe(1);
      expect(await prisma.order.count()).toBe(0);
    });

    it('never sells the same last unit twice, even at the same time', async () => {
      const { variantId } = await seedVariant(prisma, { stock: 3 });
      const results = await Promise.all(
        Array.from({ length: 6 }, () => http().post('/orders').send(validOrder(variantId, 1))),
      );
      expect(results.filter((r) => r.status === 201)).toHaveLength(3);
      expect(results.filter((r) => r.status === 409)).toHaveLength(3);
      expect(await stockOf(variantId)).toBe(0);
    });

    it('refuses a hidden product, an unknown variant and an unknown wilaya', async () => {
      const hidden = await seedVariant(prisma, { isVisible: false, name: 'H' });
      await http().post('/orders').send(validOrder(hidden.variantId)).expect(400);
      await http().post('/orders').send(validOrder(9999)).expect(400);
      const { variantId } = await seedVariant(prisma, { name: 'V' });
      await http().post('/orders').send({ ...validOrder(variantId), wilayaId: 70 }).expect(400);
      await http().post('/orders').send({ ...validOrder(variantId), items: [] }).expect(400);
    });

    it('keeps the order readable after the product is deleted', async () => {
      const { variantId, productId } = await seedVariant(prisma);
      await http().post('/orders').send(validOrder(variantId)).expect(201);
      await http().delete(`/products/${productId}`).expect(204);
      const res = await http().get('/orders/1').expect(200);
      expect(res.body.items[0]).toMatchObject({ productName: 'Ensemble', variantId: null, unitPrice: 2000 });
    });
  });

  describe('order item images', () => {
    it('gives each line the image of its color, else the main image, else null', async () => {
      const { variantId, productId } = await seedVariant(prisma);
      const color = await prisma.variant.findUniqueOrThrow({ where: { id: variantId }, select: { color: true } });
      const other = await prisma.color.create({ data: { nameAr: 'أزرق', nameFr: 'Bleu', hex: '#0000FF' } });
      await prisma.image.createMany({
        data: [
          { productId, colorId: other.id, path: 'products/1/blue', isMain: true },
          { productId, colorId: color.color.id, path: 'products/1/red', isMain: false },
        ],
      });
      await http().post('/orders').send(validOrder(variantId)).expect(201);
      let res = await http().get('/orders/1').expect(200);
      expect(res.body.items[0].imagePath).toBe('products/1/red');

      await prisma.image.deleteMany({ where: { colorId: color.color.id } });
      res = await http().get('/orders/1').expect(200);
      expect(res.body.items[0].imagePath).toBe('products/1/blue');

      await prisma.image.deleteMany({ where: { productId } });
      res = await http().get('/orders/1').expect(200);
      expect(res.body.items[0].imagePath).toBeNull();
    });

    it('is null when the product was deleted', async () => {
      const { variantId, productId } = await seedVariant(prisma);
      await prisma.image.create({ data: { productId, path: 'products/1/x', isMain: true } });
      await http().post('/orders').send(validOrder(variantId)).expect(201);
      await http().delete(`/products/${productId}`).expect(204);
      const res = await http().get('/orders/1').expect(200);
      expect(res.body.items[0].imagePath).toBeNull();
    });
  });

  describe('managing orders', () => {
    const place = async (stock = 5, quantity = 2) => {
      const { variantId } = await seedVariant(prisma, { stock });
      await http().post('/orders').send(validOrder(variantId, quantity)).expect(201);
      return variantId;
    };
    const status = (id: number, to: string) => http().patch(`/orders/${id}/status`).send({ status: to });

    it('lists newest first with filters, search and pages', async () => {
      const variantId = await place(9, 1);
      await http().post('/orders').send({ ...validOrder(variantId), customerName: 'Karim', phone: '0771111111' }).expect(201);
      await status(1, 'confirmed').expect(200);

      const all = await http().get('/orders').expect(200);
      expect(all.body.data.map((o: { id: number }) => o.id)).toEqual([2, 1]);
      expect(all.body.data[0].itemCount).toBe(1);
      expect(all.body.meta.total).toBe(2);

      const confirmed = await http().get('/orders?status=confirmed').expect(200);
      expect(confirmed.body.data.map((o: { id: number }) => o.id)).toEqual([1]);
      const byName = await http().get('/orders?search=karim').expect(200);
      expect(byName.body.data.map((o: { id: number }) => o.id)).toEqual([2]);
      const byPhone = await http().get('/orders?search=0771').expect(200);
      expect(byPhone.body.data.map((o: { id: number }) => o.id)).toEqual([2]);
      const byId = await http().get('/orders?search=1').expect(200);
      expect(byId.body.data.map((o: { id: number }) => o.id)).toContain(1);
      const paged = await http().get('/orders?pageSize=1&page=2').expect(200);
      expect(paged.body.data.map((o: { id: number }) => o.id)).toEqual([1]);
      await http().get('/orders?status=nope').expect(400);
      await http().get('/orders/99').expect(404);
    });

    it('follows pending -> confirmed -> shipped -> delivered and stamps the delivery', async () => {
      const variantId = await place(5, 2);
      await status(1, 'confirmed').expect(200);
      await status(1, 'shipped').expect(200);
      const done = await status(1, 'delivered').expect(200);
      expect(done.body.status).toBe('delivered');
      expect(done.body.deliveredAt).toEqual(expect.any(String));
      expect(await stockOf(variantId)).toBe(3);
    });

    it('refuses a step that is not allowed', async () => {
      await place();
      await status(1, 'shipped').expect(400);
      await status(1, 'delivered').expect(400);
      await status(1, 'pending').expect(400);
      await status(2, 'confirmed').expect(404);
    });

    it('gives the units back when an order is cancelled, once', async () => {
      const variantId = await place(5, 2);
      expect(await stockOf(variantId)).toBe(3);
      await status(1, 'cancelled').expect(200);
      expect(await stockOf(variantId)).toBe(5);
      await status(1, 'cancelled').expect(400);
      await status(1, 'confirmed').expect(400);
      expect(await stockOf(variantId)).toBe(5);
    });

    it('gives the units back when a shipped or delivered order is returned', async () => {
      const variantId = await place(5, 2);
      await status(1, 'confirmed').expect(200);
      await status(1, 'shipped').expect(200);
      await status(1, 'returned').expect(200);
      expect(await stockOf(variantId)).toBe(5);
    });

    it('releases stock only once when two requests cancel at the same time', async () => {
      const variantId = await place(5, 2);
      const [a, b] = await Promise.all([status(1, 'cancelled'), status(1, 'cancelled')]);
      const codes = [a.status, b.status].sort((x, y) => x - y);
      expect(codes[0]).toBe(200);
      // The loser sees either the new status (400) or the lost race (409).
      expect([400, 409]).toContain(codes[1]);
      expect(await stockOf(variantId)).toBe(5);
    });

    it('does not fail on a deleted variant when it releases stock', async () => {
      const { variantId, productId } = await seedVariant(prisma, { stock: 5 });
      await http().post('/orders').send(validOrder(variantId, 1)).expect(201);
      await http().delete(`/products/${productId}`).expect(204);
      await status(1, 'cancelled').expect(200);
    });

    it('edits the contact details only while the order has not left', async () => {
      await place();
      const edited = await http().patch('/orders/1').send({ commune: 'El Biar', note: 'Call first' }).expect(200);
      expect(edited.body).toMatchObject({ commune: 'El Biar', note: 'Call first' });
      await http().patch('/orders/1').send({ total: 1 }).expect(400);
      await http().patch('/orders/1').send({}).expect(400);
      await status(1, 'confirmed').expect(200);
      await status(1, 'shipped').expect(200);
      await http().patch('/orders/1').send({ commune: 'X' }).expect(400);
    });

    describe('editing items, delivery and deleting', () => {
      it('swaps the variant: gives the old units back, takes the new ones, reprices', async () => {
        const oldV = await place(5, 2);
        const { variantId: newV } = await seedVariant(prisma, { stock: 3, sellingPrice: 3000, purchasePrice: 1000 });
        const res = await http().patch('/orders/1').send({ items: [{ variantId: newV, quantity: 2 }] }).expect(200);
        expect(res.body).toMatchObject({ subtotal: 6000, deliveryFee: 600, total: 6600 });
        expect(res.body.items).toHaveLength(1);
        expect(await stockOf(oldV)).toBe(5);
        expect(await stockOf(newV)).toBe(1);
      });

      it('lets the order keep its own units when the quantity grows by what is left', async () => {
        const v = await place(5, 2); // 3 left
        await http().patch('/orders/1').send({ items: [{ variantId: v, quantity: 5 }] }).expect(200);
        expect(await stockOf(v)).toBe(0);
      });

      it('refuses with 409 when the stock is short and changes nothing', async () => {
        const v = await place(5, 2); // 3 left
        await http().patch('/orders/1').send({ items: [{ variantId: v, quantity: 6 }] }).expect(409);
        expect(await stockOf(v)).toBe(3);
        const order = await http().get('/orders/1').expect(200);
        expect(order.body.items[0]).toMatchObject({ variantId: v, quantity: 2 });
      });

      it('changes the delivery: the fee follows, a stop desk is checked', async () => {
        await place();
        await http().patch('/orders/1').send({ deliveryType: 'desk' }).expect(400);
        await http().patch('/orders/1').send({ deliveryType: 'desk', stopDeskId: 'NOPE' }).expect(400);
        const res = await http().patch('/orders/1').send({ deliveryType: 'desk', stopDeskId: 'D16' }).expect(200);
        expect(res.body).toMatchObject({ deliveryType: 'desk', deliveryFee: 400, stopDeskId: 'D16', total: 4400 });
        const back = await http().patch('/orders/1').send({ deliveryType: 'home' }).expect(200);
        expect(back.body).toMatchObject({ deliveryType: 'home', deliveryFee: 600, stopDeskId: null });
      });

      it('cancels the old parcel and makes a new one when the content changes', async () => {
        await place();
        const before = (await http().get('/orders/1').expect(200)).body.trackingNumber;
        expect(before).toBeTruthy();
        await http().patch('/orders/1').send({ phone: '0661234567' }).expect(200);
        const after = (await http().get('/orders/1').expect(200)).body.trackingNumber;
        expect(carrier.cancelled).toContain(before);
        expect(after).toBeTruthy();
        expect(after).not.toBe(before);
      });

      it('keeps the parcel when only the note changes', async () => {
        await place();
        const before = (await http().get('/orders/1').expect(200)).body.trackingNumber;
        await http().patch('/orders/1').send({ note: 'ring twice' }).expect(200);
        expect((await http().get('/orders/1').expect(200)).body.trackingNumber).toBe(before);
        expect(carrier.cancelled).toEqual([]);
      });

      it('refuses to edit the items of an order that has left', async () => {
        const v = await place();
        await status(1, 'confirmed').expect(200);
        await status(1, 'shipped').expect(200);
        await http().patch('/orders/1').send({ items: [{ variantId: v, quantity: 1 }] }).expect(400);
      });

      it('deletes a pending order: stock back, parcel cancelled', async () => {
        const v = await place(5, 2);
        const tracking = (await http().get('/orders/1').expect(200)).body.trackingNumber;
        await http().delete('/orders/1').expect(204);
        await http().get('/orders/1').expect(404);
        expect(await stockOf(v)).toBe(5);
        expect(carrier.cancelled).toContain(tracking);
        await http().delete('/orders/1').expect(404);
      });

      it('does not give stock back twice for a cancelled order that is deleted', async () => {
        const v = await place(5, 2);
        await status(1, 'cancelled').expect(200);
        await http().delete('/orders/1').expect(204);
        expect(await stockOf(v)).toBe(5);
      });
    });
  });
});
