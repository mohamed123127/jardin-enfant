import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, resetDatabase } from './helpers.js';

describe('Stock check (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  });
  afterAll(() => app.close());

  beforeEach(async () => {
    await resetDatabase(prisma);
    await http()
      .post('/products')
      .send({
        name: 'T',
        description: 'D',
        purchasePrice: 1,
        sellingPrice: 2,
        gender: 'girl',
      })
      .expect(201);
    await prisma.size.create({
      data: { name: 3, maxName: 3, unitName: 'years', order: 3 },
    });
    await prisma.color.create({
      data: { nameAr: 'أحمر', nameFr: 'Rouge', hex: '#FF0000' },
    });
    await http()
      .post('/products/1/variants')
      .send({ sizeId: 1, colorId: 1, stock: 3 })
      .expect(201);
  });

  const check = (items: unknown[]) =>
    http().post('/stock/check').send({ items });

  it('accepts a quantity that is in stock', async () => {
    const res = await check([{ variantId: 1, quantity: 3 }]).expect(200);
    expect(res.body).toEqual({
      ok: true,
      items: [{ variantId: 1, requested: 3, available: 3, ok: true }],
    });
  });

  it('adds up lines of the same variant', async () => {
    const res = await check([
      { variantId: 1, quantity: 2 },
      { variantId: 1, quantity: 2 },
    ]).expect(200);
    expect(res.body.ok).toBe(false);
    expect(res.body.items[0]).toMatchObject({ requested: 4, available: 3 });
  });

  it('reports an unknown variant as unavailable', async () => {
    const res = await check([{ variantId: 99, quantity: 1 }]).expect(200);
    expect(res.body.items[0]).toMatchObject({ available: 0, ok: false });
  });

  it('treats a hidden product as unavailable', async () => {
    await http().patch('/products/1').send({ isVisible: false }).expect(200);
    const res = await check([{ variantId: 1, quantity: 1 }]).expect(200);
    expect(res.body.ok).toBe(false);
  });

  it('rejects an empty cart', async () => {
    await check([]).expect(400);
  });

  it('lists visible products only when asked', async () => {
    await http().patch('/products/1').send({ isVisible: false }).expect(200);
    const all = await http().get('/products').expect(200);
    const visible = await http().get('/products?visible=true').expect(200);
    expect(all.body.data).toHaveLength(1);
    expect(visible.body.data).toHaveLength(0);
  });
});
