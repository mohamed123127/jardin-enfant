import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, resetDatabase } from './helpers.js';

describe('Variants (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const http = () => request(app.getHttpServer());
  let barcode: number;
  const url = (productId = 1) => `/products/${productId}/variants`;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  });
  afterAll(() => app.close());

  beforeEach(async () => {
    await resetDatabase(prisma);
    const product = await http()
      .post('/products')
      .send({
        name: 'T',
        description: 'D',
        purchasePrice: 1,
        sellingPrice: 2,
        gender: 'girl',
      })
      .expect(201);
    barcode = product.body.barcode;
    // sizes 1-3: 3, 4, 5 years. size 4: 6 months. colors 1-2.
    for (const [name, unitName] of [
      [3, 'years'],
      [4, 'years'],
      [5, 'years'],
      [6, 'months'],
    ] as const) {
      await prisma.size.create({ data: { name, maxName: name, unitName, order: name } });
    }
    await prisma.color.create({
      data: { nameAr: 'أحمر', nameFr: 'Rouge', hex: '#FF0000' },
    });
    await prisma.color.create({
      data: { nameAr: 'أزرق', nameFr: 'Bleu', hex: '#0000FF' },
    });
  });

  const create = (sizeId: number, colorId = 1, stock = 5, productId = 1) =>
    http().post(url(productId)).send({ sizeId, colorId, stock });

  describe('create', () => {
    it('builds the 12-digit barcode from the product barcode and a running number', async () => {
      const first = await create(1).expect(201);
      expect(first.body).toMatchObject({
        productId: 1,
        barcode: barcode * 1000 + 1,
        stock: 5,
        size: { id: 1, name: 3, unitName: 'years' },
        color: { id: 1, hex: '#FF0000' },
      });
      const second = await create(2).expect(201);
      expect(second.body.barcode).toBe(barcode * 1000 + 2);
      expect(String(first.body.barcode)).toHaveLength(12);
      expect(String(first.body.barcode).startsWith(String(barcode))).toBe(true);
    });

    it('accepts a stock of 0', async () => {
      const res = await create(1, 1, 0).expect(201);
      expect(res.body.stock).toBe(0);
    });

    it('never reuses the number of a deleted variant, in the middle or at the end', async () => {
      await create(1).expect(201); // 001
      const middle = await create(2).expect(201); // 002
      const last = await create(3).expect(201); // 003
      await http().delete(`${url()}/${middle.body.id}`).expect(204);
      await http().delete(`${url()}/${last.body.id}`).expect(204);
      const next = await create(1, 2).expect(201);
      expect(next.body.barcode).toBe(barcode * 1000 + 4);
    });

    it('does not use a number when the creation fails', async () => {
      await create(1).expect(201); // 001
      await create(1).expect(409); // same size and color
      await create(1, 99).expect(400); // missing color
      await create(4).expect(409); // mixed unit
      const next = await create(2).expect(201);
      expect(next.body.barcode).toBe(barcode * 1000 + 2);
    });

    it('gives different numbers to variants created at the same time', async () => {
      const sizes = [1, 2, 3];
      const colors = [1, 2];
      const requests = sizes.flatMap((s) =>
        colors.map((c) => create(s, c).expect(201)),
      );
      const results = await Promise.all(requests);
      const numbers = results
        .map((r) => r.body.barcode - barcode * 1000)
        .sort((a, b) => a - b);
      expect(numbers).toEqual([1, 2, 3, 4, 5, 6]);
    });

    it('refuses the same size and color twice for a product, but not for another product', async () => {
      await create(1).expect(201);
      await create(1).expect(409);
      await create(1, 2).expect(201);
      await http()
        .post('/products')
        .send({
          name: 'B',
          description: 'D',
          purchasePrice: 1,
          sellingPrice: 2,
          gender: 'boy',
        })
        .expect(201);
      await create(1, 1, 5, 2).expect(201);
    });

    it('refuses a size in another unit than the product', async () => {
      await create(1).expect(201); // years
      const res = await create(4).expect(409); // months
      expect(res.body.message).toMatch(/months/);
      await http()
        .post('/products')
        .send({
          name: 'B',
          description: 'D',
          purchasePrice: 1,
          sellingPrice: 2,
          gender: 'boy',
        })
        .expect(201);
      await create(4, 1, 5, 2).expect(201);
    });

    it('returns 400 for a missing size or color, naming the field', async () => {
      const size = await create(99).expect(400);
      expect(size.body.errors).toEqual([
        { path: 'sizeId', message: 'Size 99 not found' },
      ]);
      const color = await create(1, 99).expect(400);
      expect(color.body.errors).toEqual([
        { path: 'colorId', message: 'Color 99 not found' },
      ]);
      const both = await create(98, 99).expect(400);
      expect(both.body.errors).toHaveLength(2);
    });

    it('returns 400 for bad input', async () => {
      for (const payload of [
        { sizeId: 1, colorId: 1 },
        { sizeId: 1, colorId: 1, stock: -1 },
        { sizeId: 1, colorId: 1, stock: 1.5 },
        { sizeId: 'a', colorId: 1, stock: 1 },
        { sizeId: 1, colorId: 1, stock: 1, barcode: 123 },
      ]) {
        await http().post(url()).send(payload).expect(400);
      }
      expect(await prisma.variant.count()).toBe(0);
    });

    it('returns 404 for a missing product', async () => {
      await create(1, 1, 5, 99).expect(404);
    });

    it('stops at 999 variants per product', async () => {
      await prisma.product.update({
        where: { id: 1 },
        data: { lastVariantNumber: 998 },
      });
      const last = await create(1).expect(201);
      expect(last.body.barcode).toBe(barcode * 1000 + 999);
      const res = await create(2).expect(409);
      expect(res.body.message).toMatch(/999/);
      expect(
        (await prisma.product.findUniqueOrThrow({ where: { id: 1 } }))
          .lastVariantNumber,
      ).toBe(999);
    });
  });

  describe('list', () => {
    it('lists the variants of one product only', async () => {
      await create(1).expect(201);
      await create(2).expect(201);
      await http()
        .post('/products')
        .send({
          name: 'B',
          description: 'D',
          purchasePrice: 1,
          sellingPrice: 2,
          gender: 'boy',
        })
        .expect(201);
      await create(1, 1, 5, 2).expect(201);
      const res = await http().get(url()).expect(200);
      expect(res.body.map((v: { size: { id: number } }) => v.size.id)).toEqual([
        1, 2,
      ]);
      const other = await http().get(url(2)).expect(200);
      expect(other.body).toHaveLength(1);
    });

    it('is empty without variants and 404 for a missing product', async () => {
      await http().get(url()).expect(200).expect([]);
      await http().get(url(99)).expect(404);
    });
  });

  describe('update (stock only)', () => {
    it('changes the stock and keeps barcode, size and color', async () => {
      const created = await create(1).expect(201);
      const res = await http()
        .patch(`${url()}/${created.body.id}`)
        .send({ stock: 42 })
        .expect(200);
      expect(res.body).toEqual({ ...created.body, stock: 42 });
    });

    it('refuses to change size, color or barcode', async () => {
      const created = await create(1).expect(201);
      for (const payload of [
        { sizeId: 2 },
        { colorId: 2 },
        { barcode: 1 },
        { stock: 1, sizeId: 2 },
      ]) {
        await http()
          .patch(`${url()}/${created.body.id}`)
          .send(payload)
          .expect(400);
      }
      const stored = await prisma.variant.findUniqueOrThrow({
        where: { id: created.body.id },
      });
      expect(stored).toMatchObject({ sizeId: 1, colorId: 1, stock: 5 });
    });

    it('refuses a bad stock', async () => {
      const created = await create(1).expect(201);
      await http()
        .patch(`${url()}/${created.body.id}`)
        .send({ stock: -1 })
        .expect(400);
      await http().patch(`${url()}/${created.body.id}`).send({}).expect(400);
    });

    it('returns 404 for a missing variant or one of another product', async () => {
      const created = await create(1).expect(201);
      await http().patch(`${url()}/99`).send({ stock: 1 }).expect(404);
      await http()
        .patch(`${url(99)}/${created.body.id}`)
        .send({ stock: 1 })
        .expect(404);
    });
  });

  describe('delete', () => {
    it('deletes only the variant', async () => {
      const created = await create(1).expect(201);
      await http().delete(`${url()}/${created.body.id}`).expect(204);
      expect(await prisma.variant.count()).toBe(0);
      expect(await prisma.product.count()).toBe(1);
      expect(await prisma.size.count()).toBe(4);
      expect(await prisma.color.count()).toBe(2);
    });

    it('returns 404 for a missing variant or one of another product', async () => {
      const created = await create(1).expect(201);
      await http().delete(`${url()}/99`).expect(404);
      await http()
        .delete(`${url(99)}/${created.body.id}`)
        .expect(404);
      expect(await prisma.variant.count()).toBe(1);
    });

    it('lets a product change unit once all its variants are gone', async () => {
      const created = await create(1).expect(201);
      await http().delete(`${url()}/${created.body.id}`).expect(204);
      await create(4).expect(201);
    });
  });

  it('shows the age range on the product', async () => {
    await create(1).expect(201);
    await create(3).expect(201);
    const res = await http().get('/products/1').expect(200);
    expect(res.body.ageRange).toEqual({ min: 3, max: 5, unit: 'years' });
    expect(res.body.variants).toHaveLength(2);
  });
});
