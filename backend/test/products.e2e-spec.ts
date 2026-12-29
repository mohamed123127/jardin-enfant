import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { productBarcode } from '../src/products/barcode.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, resetDatabase } from './helpers.js';

describe('Products (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const http = () => request(app.getHttpServer());
  const body = {
    name: 'T-shirt',
    description: 'Soft cotton',
    purchasePrice: 800,
    sellingPrice: 1500,
    gender: 'boy',
  };

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  });
  beforeEach(() => resetDatabase(prisma));
  afterAll(() => app.close());

  async function seedVariant(
    productId: number,
    size: { name: number; unitName: 'months' | 'years' },
    n: number,
  ) {
    const sizeRow = await prisma.size.upsert({
      where: { name_maxName_unitName: {
          name: size.name,
          maxName: size.name,
          unitName: size.unitName,
        } },
      update: {},
      create: { ...size, maxName: size.name, order: size.name },
    });
    const color = await prisma.color.upsert({
      where: { hex: '#FF0000' },
      update: {},
      create: { nameAr: 'أحمر', nameFr: 'Rouge', hex: '#FF0000' },
    });
    const product = await prisma.product.findUniqueOrThrow({
      where: { id: productId },
    });
    return prisma.variant.create({
      data: {
        productId,
        sizeId: sizeRow.id,
        colorId: color.id,
        barcode: BigInt(product.barcode) * 1000n + BigInt(n),
        stock: 5,
      },
    });
  }

  describe('create and read', () => {
    it('creates a product with a generated barcode and defaults', async () => {
      const res = await http().post('/products').send(body).expect(201);
      expect(res.body).toMatchObject({
        id: 1,
        barcode: productBarcode(1),
        ...body,
        oldPrice: null,
        isVisible: true,
        ageRange: null,
        variants: [],
        images: [],
      });
      expect(String(res.body.barcode)).toMatch(/^[1-9]\d{8}$/);
      expect(res.body).not.toHaveProperty('lastVariantNumber');
    });

    it('keeps oldPrice and isVisible when sent', async () => {
      const res = await http()
        .post('/products')
        .send({ ...body, oldPrice: 2000, isVisible: false })
        .expect(201);
      expect(res.body).toMatchObject({ oldPrice: 2000, isVisible: false });
    });

    it('gives each product a different barcode, even when created at the same time', async () => {
      const results = await Promise.all(
        Array.from({ length: 15 }, () =>
          http().post('/products').send(body).expect(201),
        ),
      );
      const barcodes = results.map((r) => r.body.barcode);
      expect(new Set(barcodes).size).toBe(15);
      const ids = results.map((r) => r.body.id).sort((a, b) => a - b);
      expect(ids).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
      for (const r of results)
        expect(r.body.barcode).toBe(productBarcode(r.body.id));
    });

    it('returns 400 for bad input', async () => {
      const bad = [
        { ...body, name: '' },
        { ...body, sellingPrice: -1 },
        { ...body, sellingPrice: 10.5 },
        { ...body, gender: 'x' },
        { ...body, oldPrice: 1500 },
        { ...body, barcode: 123_456_789 },
        { name: 'only a name' },
      ];
      for (const payload of bad)
        await http().post('/products').send(payload).expect(400);
      expect(await prisma.product.count()).toBe(0);
    });

    it('reads one product with variants, images and age range', async () => {
      await http().post('/products').send(body).expect(201);
      await seedVariant(1, { name: 3, unitName: 'years' }, 1);
      await seedVariant(1, { name: 10, unitName: 'years' }, 2);
      const res = await http().get('/products/1').expect(200);
      expect(res.body.ageRange).toEqual({ min: 3, max: 10, unit: 'years' });
      expect(res.body.variants).toHaveLength(2);
    });

    it('returns variant barcodes as numbers', async () => {
      const created = await http().post('/products').send(body).expect(201);
      await seedVariant(1, { name: 3, unitName: 'years' }, 1);
      const res = await http().get('/products/1').expect(200);
      expect(res.body.variants[0].barcode).toBe(
        created.body.barcode * 1000 + 1,
      );
      expect(res.body.variants[0]).toMatchObject({
        stock: 5,
        size: { name: 3 },
        color: { hex: '#FF0000' },
      });
    });

    it('returns 404 or 400 for a bad id', async () => {
      await http().get('/products/99').expect(404);
      await http().get('/products/abc').expect(400);
    });
  });

  describe('update', () => {
    beforeEach(async () => {
      await http()
        .post('/products')
        .send({ ...body, oldPrice: 2000 })
        .expect(201);
    });

    it('updates some fields and keeps the others and the barcode', async () => {
      const before = await http().get('/products/1').expect(200);
      const res = await http()
        .patch('/products/1')
        .send({ name: 'Polo', isVisible: false })
        .expect(200);
      expect(res.body).toMatchObject({
        name: 'Polo',
        isVisible: false,
        sellingPrice: 1500,
      });
      expect(res.body.barcode).toBe(before.body.barcode);
    });

    it('can clear oldPrice', async () => {
      const res = await http()
        .patch('/products/1')
        .send({ oldPrice: null })
        .expect(200);
      expect(res.body.oldPrice).toBeNull();
    });

    it('checks oldPrice against the stored sellingPrice', async () => {
      await http().patch('/products/1').send({ oldPrice: 1500 }).expect(400);
      await http()
        .patch('/products/1')
        .send({ sellingPrice: 2000 })
        .expect(400);
      await http()
        .patch('/products/1')
        .send({ sellingPrice: 2500, oldPrice: 3000 })
        .expect(200);
    });

    it('rejects the barcode, an empty body and bad values', async () => {
      await http()
        .patch('/products/1')
        .send({ barcode: 123_456_789 })
        .expect(400);
      await http().patch('/products/1').send({}).expect(400);
      await http().patch('/products/1').send({ gender: 'x' }).expect(400);
    });

    it('returns 404 for a missing product', async () => {
      await http().patch('/products/99').send({ name: 'X' }).expect(404);
      await http()
        .patch('/products/99')
        .send({ sellingPrice: 100 })
        .expect(404);
    });
  });

  describe('description', () => {
    it('is optional on create and stored as an empty string', async () => {
      const { description: _description, ...without } = body;
      const missing = await http().post('/products').send(without).expect(201);
      expect(missing.body.description).toBe('');
      const blank = await http().post('/products').send({ ...body, description: '   ' }).expect(201);
      expect(blank.body.description).toBe('');
    });

    it('can be cleared on update, and is kept when not sent', async () => {
      await http().post('/products').send(body).expect(201);
      await http().patch('/products/1').send({ name: 'Other' }).expect(200);
      expect((await http().get('/products/1').expect(200)).body.description).toBe(body.description);
      const res = await http().patch('/products/1').send({ description: '' }).expect(200);
      expect(res.body.description).toBe('');
    });
  });

  describe('measurements', () => {
    const publicGet = (url: string) => http().get(url).set('x-test-anonymous', '1');
    let size3: number;
    let size10: number;
    let size5: number;

    beforeEach(async () => {
      await http().post('/products').send(body).expect(201);
      size3 = (await seedVariant(1, { name: 3, unitName: 'years' }, 1)).sizeId;
      size10 = (await seedVariant(1, { name: 10, unitName: 'years' }, 2)).sizeId;
      size5 = (await prisma.size.create({ data: { name: 5, maxName: 5, unitName: 'years', order: 5 } })).id;
    });

    it('starts empty', async () => {
      expect((await http().get('/products/1').expect(200)).body.measurements).toEqual([]);
    });

    it('saves the chest width of a dress', async () => {
      const res = await http()
        .patch('/products/1')
        .send({ measurements: [{ sizeId: size3, chestWidth: 30, sleeveLength: 35, shirtLength: 50 }] })
        .expect(200);
      expect(res.body.measurements).toEqual([
        { sizeId: size3, shirtLength: 50, sleeveLength: 35, pantsLength: null, chestWidth: 30 },
      ]);
    });

    it('saves them on update, in size order, for admins and visitors', async () => {
      const res = await http()
        .patch('/products/1')
        .send({
          measurements: [
            { sizeId: size10, shirtLength: 52, sleeveLength: 40, pantsLength: 70 },
            { sizeId: size3, shirtLength: 38 },
          ],
        })
        .expect(200);
      const expected = [
        { sizeId: size3, shirtLength: 38, sleeveLength: null, pantsLength: null, chestWidth: null },
        { sizeId: size10, shirtLength: 52, sleeveLength: 40, pantsLength: 70, chestWidth: null },
      ];
      expect(res.body.measurements).toEqual(expected);
      expect((await http().get('/products/1').expect(200)).body.measurements).toEqual(expected);
      expect((await publicGet('/products/1').expect(200)).body.measurements).toEqual(expected);
    });

    it('replaces the whole set, and keeps it when measurements are not sent', async () => {
      await http().patch('/products/1').send({ measurements: [{ sizeId: size3, shirtLength: 38 }] }).expect(200);
      await http().patch('/products/1').send({ name: 'Other' }).expect(200);
      expect((await http().get('/products/1').expect(200)).body.measurements).toHaveLength(1);
      const res = await http()
        .patch('/products/1')
        .send({ measurements: [{ sizeId: size10, pantsLength: 66 }, { sizeId: size3 }] })
        .expect(200);
      expect(res.body.measurements).toEqual([
        { sizeId: size10, shirtLength: null, sleeveLength: null, pantsLength: 66, chestWidth: null },
      ]);
      const cleared = await http().patch('/products/1').send({ measurements: [] }).expect(200);
      expect(cleared.body.measurements).toEqual([]);
    });

    it('saves them on create when the product has the size, and rejects them otherwise', async () => {
      const res = await http()
        .post('/products')
        .send({ ...body, measurements: [] })
        .expect(201);
      expect(res.body.measurements).toEqual([]);
      const refused = await http()
        .post('/products')
        .send({ ...body, measurements: [{ sizeId: size3, shirtLength: 38 }] })
        .expect(400);
      expect(refused.body.errors[0].path).toBe('measurements.0.sizeId');
      expect(await prisma.product.count()).toBe(2);
      expect(await prisma.sizeMeasure.count()).toBe(0);
    });

    it('rejects a size the product has no variant of, and saves nothing', async () => {
      await http()
        .patch('/products/1')
        .send({ name: 'Renamed', measurements: [{ sizeId: size3, shirtLength: 38 }, { sizeId: size5, shirtLength: 40 }] })
        .expect(400);
      expect(await prisma.sizeMeasure.count()).toBe(0);
      expect((await http().get('/products/1').expect(200)).body.name).toBe('T-shirt');
    });

    it('rejects a size listed twice and bad lengths', async () => {
      for (const measurements of [
        [{ sizeId: size3 }, { sizeId: size3 }],
        [{ sizeId: size3, shirtLength: 0 }],
        [{ sizeId: size3, shirtLength: 301 }],
        [{ sizeId: size3, sleeveLength: 10.55 }],
        [{ sizeId: size3, chestWidth: 301 }],
      ]) {
        await http().patch('/products/1').send({ measurements }).expect(400);
      }
    });

    it('goes away with the last variant of its size, and with the product', async () => {
      await http()
        .patch('/products/1')
        .send({ measurements: [{ sizeId: size3, shirtLength: 38 }, { sizeId: size10, shirtLength: 52 }] })
        .expect(200);
      const variant = await prisma.variant.findFirstOrThrow({ where: { sizeId: size3 } });
      await http().delete(`/products/1/variants/${variant.id}`).expect(204);
      expect((await http().get('/products/1').expect(200)).body.measurements).toEqual([
        { sizeId: size10, shirtLength: 52, sleeveLength: null, pantsLength: null, chestWidth: null },
      ]);
      await http().delete('/products/1').expect(204);
      expect(await prisma.sizeMeasure.count()).toBe(0);
    });
  });

  describe('delete', () => {
    it('deletes a product with its variants and images', async () => {
      await http().post('/products').send(body).expect(201);
      await seedVariant(1, { name: 3, unitName: 'years' }, 1);
      await prisma.image.create({
        data: { productId: 1, path: 'products/1/a', isMain: true },
      });
      await http().delete('/products/1').expect(204);
      expect(await prisma.product.count()).toBe(0);
      expect(await prisma.variant.count()).toBe(0);
      expect(await prisma.image.count()).toBe(0);
      expect(await prisma.size.count()).toBe(1);
      expect(await prisma.color.count()).toBe(1);
    });

    it('returns 404 for a missing product', async () => {
      await http().delete('/products/99').expect(404);
    });
  });

  describe('list and pagination', () => {
    async function createProducts(count: number) {
      for (let i = 1; i <= count; i++) {
        await http()
          .post('/products')
          .send({ ...body, name: `P${i}` })
          .expect(201);
      }
    }

    it('returns an empty first page when there are no products', async () => {
      const res = await http().get('/products').expect(200);
      expect(res.body).toEqual({
        data: [],
        meta: { page: 1, pageSize: 12, total: 0, totalPages: 0 },
      });
    });

    it('uses a page size of 12 by default', async () => {
      await createProducts(25);
      const res = await http().get('/products').expect(200);
      expect(res.body.data).toHaveLength(12);
      expect(res.body.meta).toEqual({
        page: 1,
        pageSize: 12,
        total: 25,
        totalPages: 3,
      });
    });

    it('returns newest first, with no overlap between pages', async () => {
      await createProducts(25);
      const pages = await Promise.all(
        [1, 2, 3].map((p) => http().get(`/products?page=${p}`).expect(200)),
      );
      const ids = pages.flatMap((r) =>
        r.body.data.map((p: { id: number }) => p.id),
      );
      expect(ids).toEqual(Array.from({ length: 25 }, (_, i) => 25 - i));
      expect(pages[2].body.data).toHaveLength(1);
    });

    it('returns an empty page past the end', async () => {
      await createProducts(3);
      const res = await http().get('/products?page=5').expect(200);
      expect(res.body.data).toEqual([]);
      expect(res.body.meta).toEqual({
        page: 5,
        pageSize: 12,
        total: 3,
        totalPages: 1,
      });
    });

    it('handles an exact multiple of the page size', async () => {
      await createProducts(24);
      const res = await http().get('/products?page=2').expect(200);
      expect(res.body.data).toHaveLength(12);
      expect(res.body.meta.totalPages).toBe(2);
    });

    it('accepts a custom page size up to 100', async () => {
      await createProducts(7);
      const res = await http().get('/products?pageSize=5').expect(200);
      expect(res.body.data).toHaveLength(5);
      expect(res.body.meta).toMatchObject({ pageSize: 5, totalPages: 2 });
      await http().get('/products?pageSize=100').expect(200);
    });

    it('rejects bad page parameters with 400', async () => {
      for (const query of [
        'pageSize=101',
        'pageSize=0',
        'page=0',
        'page=-1',
        'page=abc',
        'pageSize=1.5',
      ]) {
        const res = await http().get(`/products?${query}`).expect(400);
        expect(res.body.errors).toHaveLength(1);
      }
    });

    it('shows the age range and the main image of each product', async () => {
      await createProducts(2);
      await seedVariant(1, { name: 3, unitName: 'months' }, 1);
      await seedVariant(1, { name: 12, unitName: 'months' }, 2);
      await prisma.image.createMany({
        data: [
          { productId: 1, path: 'products/1/a', isMain: false },
          { productId: 1, path: 'products/1/b', isMain: true },
        ],
      });
      const res = await http().get('/products').expect(200);
      const [second, first] = res.body.data;
      expect(first.id).toBe(1);
      expect(first.ageRange).toEqual({ min: 3, max: 12, unit: 'months' });
      expect(first.mainImage).toMatchObject({ path: 'products/1/b' });
      expect(second.ageRange).toBeNull();
      expect(second.mainImage).toBeNull();
      expect(first).not.toHaveProperty('variants');
      expect(first).not.toHaveProperty('lastVariantNumber');
    });

    it('lists the colour and size pairs that are in stock', async () => {
      await createProducts(1);
      await seedVariant(1, { name: 3, unitName: 'years' }, 1);
      const soldOut = await seedVariant(1, { name: 4, unitName: 'years' }, 2);
      await prisma.variant.update({ where: { id: soldOut.id }, data: { stock: 0 } });
      const res = await http().get('/products').expect(200);
      const color = await prisma.color.findUniqueOrThrow({ where: { hex: '#FF0000' } });
      expect(res.body.data[0].inStock).toEqual([
        { colorId: color.id, size: 3, maxSize: 3, unit: 'years' },
      ]);
    });

    it('lists hidden products too', async () => {
      await http()
        .post('/products')
        .send({ ...body, isVisible: false })
        .expect(201);
      const res = await http().get('/products').expect(200);
      expect(res.body.data).toHaveLength(1);
    });

    describe('filters and sorting', () => {
      async function make(data: Record<string, unknown>) {
        const res = await http()
          .post('/products')
          .send({ ...body, ...data })
          .expect(201);
        return res.body.id as number;
      }
      const names = (res: { body: { data: { name: string }[] } }) =>
        res.body.data.map((p) => p.name);

      it('filters by name or barcode, gender, promo and stock', async () => {
        const a = await make({ name: 'Blue Shirt', sellingPrice: 2000, gender: 'boy' });
        await make({ name: 'Red Dress', sellingPrice: 1000, oldPrice: 1500, gender: 'girl' });
        await seedVariant(a, { name: 3, unitName: 'years' }, 1);
        const search = (qs: string) => http().get(`/products?${qs}`).expect(200);

        expect(names(await search('q=dress'))).toEqual(['Red Dress']);
        const barcode = (await prisma.product.findUniqueOrThrow({ where: { id: a } })).barcode;
        expect(names(await search(`q=${barcode}`))).toEqual(['Blue Shirt']);
        expect(names(await search('gender=girl'))).toEqual(['Red Dress']);
        expect(names(await search('promo=true'))).toEqual(['Red Dress']);
        expect(names(await search('promo=false'))).toEqual(['Blue Shirt']);
        expect(names(await search('stock=in'))).toEqual(['Blue Shirt']);
        expect(names(await search('stock=out'))).toEqual(['Red Dress']);
        expect((await search('stock=in&q=dress')).body.meta.total).toBe(0);
      });

      it('filters by category and sorts', async () => {
        const cat = await prisma.category.create({ data: { nameFr: 'Robes', nameAr: 'فساتين' } });
        await make({ name: 'B', sellingPrice: 2000, categoryIds: [cat.id] });
        await make({ name: 'A', sellingPrice: 1000 });
        const get = (qs: string) => http().get(`/products?${qs}`).expect(200);

        expect(names(await get(`categoryId=${cat.id}`))).toEqual(['B']);
        expect(names(await get('sort=price_asc'))).toEqual(['A', 'B']);
        expect(names(await get('sort=price_desc'))).toEqual(['B', 'A']);
        expect(names(await get('sort=name_asc'))).toEqual(['A', 'B']);
        expect(names(await get('sort=oldest'))).toEqual(['B', 'A']);
        await http().get('/products?sort=cost').expect(400);
      });
    });

    describe('place in the store', () => {
      const make = async (name: string) =>
        (await http().post('/products').send({ ...body, name }).expect(201)).body.id as number;
      const order = async () =>
        (await http().get('/products').expect(200)).body.data.map((p: { name: string; position: number }) => `${p.name}:${p.position}`);

      it('puts new products first and moves one to a place', async () => {
        const a = await make('A');
        await make('B');
        const c = await make('C');
        expect(await order()).toEqual(['C:1', 'B:2', 'A:3']);

        await http().patch(`/products/${a}/position`).send({ position: 1 }).expect(200);
        expect(await order()).toEqual(['A:1', 'C:2', 'B:3']);
        await http().patch(`/products/${a}/position`).send({ position: 3 }).expect(200);
        expect(await order()).toEqual(['C:1', 'B:2', 'A:3']);
        await http().patch(`/products/${c}/position`).send({ position: 99 }).expect(200);
        expect(await order()).toEqual(['B:1', 'A:2', 'C:3']);
      });

      it('closes the gap when a product is deleted, and rejects bad input', async () => {
        const a = await make('A');
        const b = await make('B');
        await make('C');
        await http().delete(`/products/${b}`).expect(204);
        expect(await order()).toEqual(['C:1', 'A:2']);
        await http().patch(`/products/${a}/position`).send({ position: 0 }).expect(400);
        await http().patch(`/products/${a}/position`).send({}).expect(400);
        await http().patch('/products/9999/position').send({ position: 1 }).expect(404);
      });
    });
  });
});
