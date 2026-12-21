import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, resetDatabase } from './helpers.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';

describe('Sizes (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const http = () => request(app.getHttpServer());
  const threeYears = { name: 3, unitName: 'years', order: 5 };

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  });
  beforeEach(() => resetDatabase(prisma));
  afterAll(() => app.close());

  it('creates, reads, updates and deletes a size', async () => {
    const created = await http().post('/sizes').send(threeYears).expect(201);
    expect(created.body).toEqual({ id: 1, ...threeYears, maxName: 3 });
    await http().get('/sizes/1').expect(200).expect(created.body);
    const updated = await http()
      .patch('/sizes/1')
      .send({ order: 9 })
      .expect(200);
    expect(updated.body.order).toBe(9);
    await http().delete('/sizes/1').expect(204);
    await http().get('/sizes/1').expect(404);
  });

  it('lists sizes by order, then id', async () => {
    await http()
      .post('/sizes')
      .send({ name: 4, unitName: 'years', order: 2 })
      .expect(201);
    await http()
      .post('/sizes')
      .send({ name: 3, unitName: 'months', order: 1 })
      .expect(201);
    await http()
      .post('/sizes')
      .send({ name: 6, unitName: 'months', order: 1 })
      .expect(201);
    const list = await http().get('/sizes').expect(200);
    expect(list.body.map((s: { id: number }) => s.id)).toEqual([2, 3, 1]);
  });

  it('allows the same number in months and in years', async () => {
    await http()
      .post('/sizes')
      .send({ name: 3, unitName: 'months', order: 1 })
      .expect(201);
    await http().post('/sizes').send(threeYears).expect(201);
  });

  it('returns 409 for the same number and unit twice', async () => {
    await http().post('/sizes').send(threeYears).expect(201);
    await http()
      .post('/sizes')
      .send({ ...threeYears, order: 7 })
      .expect(409);
  });

  it('returns 400 for bad input', async () => {
    await http()
      .post('/sizes')
      .send({ ...threeYears, unitName: 'days' })
      .expect(400);
    await http()
      .post('/sizes')
      .send({ ...threeYears, name: 0 })
      .expect(400);
    await http().patch('/sizes/1').send({}).expect(400);
  });

  it('stores an age range and keeps single ages apart from ranges', async () => {
    const range = await http()
      .post('/sizes')
      .send({ name: 1, maxName: 2, unitName: 'years', order: 1 })
      .expect(201);
    expect(range.body).toMatchObject({ name: 1, maxName: 2 });
    await http()
      .post('/sizes')
      .send({ name: 1, unitName: 'years', order: 2 })
      .expect(201);
    await http()
      .post('/sizes')
      .send({ name: 1, maxName: 2, unitName: 'years', order: 3 })
      .expect(409);
  });

  it('rejects a range whose top is below its start', async () => {
    await http()
      .post('/sizes')
      .send({ name: 3, maxName: 2, unitName: 'years', order: 1 })
      .expect(400);
    await http().post('/sizes').send(threeYears).expect(201);
    await http().patch('/sizes/1').send({ maxName: 2 }).expect(400);
    await http().patch('/sizes/1').send({ name: 4 }).expect(400);
    await http().patch('/sizes/1').send({ name: 4, maxName: 3 }).expect(400);
    const ok = await http()
      .patch('/sizes/1')
      .send({ name: 2, maxName: 4 })
      .expect(200);
    expect(ok.body).toMatchObject({ name: 2, maxName: 4 });
  });

  it('returns 404 for a missing size', async () => {
    await http().get('/sizes/99').expect(404);
    await http().patch('/sizes/99').send({ order: 1 }).expect(404);
    await http().delete('/sizes/99').expect(404);
  });

  it('blocks deleting a size used by a variant', async () => {
    await http().post('/sizes').send(threeYears).expect(201);
    await prisma.color.create({
      data: { nameAr: 'أحمر', nameFr: 'Rouge', hex: '#FF0000' },
    });
    await prisma.product.create({
      data: {
        id: 1,
        barcode: 100000001,
        name: 'T',
        description: 'D',
        purchasePrice: 1,
        sellingPrice: 2,
        gender: 'boy',
        variants: {
          create: { sizeId: 1, colorId: 1, barcode: 100000001001, stock: 1 },
        },
      },
    });
    await http().delete('/sizes/1').expect(409);
    await http().get('/sizes/1').expect(200);
  });
});
