import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { today } from '../src/common/dates.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, resetDatabase, seedVariant, validOrder } from './helpers.js';

describe('Stats (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    await prisma.wilaya.updateMany({ where: { id: { in: [16, 31] } }, data: { homeFee: 500 } });
  });
  afterAll(async () => {
    await prisma.wilaya.updateMany({ where: { id: { in: [16, 31] } }, data: { homeFee: 0 } });
    await app.close();
  });
  beforeEach(() => resetDatabase(prisma));

  it('is empty, with a zero for every day of the default 30 days', async () => {
    const res = await http().get('/stats/overview').expect(200);
    expect(res.body).toMatchObject({ orders: 0, revenue: 0, averageOrder: 0, pendingOrders: 0 });
    expect(res.body.daily).toHaveLength(30);
    expect(res.body.daily.at(-1)).toEqual({ date: today(), orders: 0, revenue: 0 });
    expect(res.body.statusCounts).toEqual({ pending: 0, confirmed: 0, shipped: 0, delivered: 0, cancelled: 0, returned: 0 });
  });

  it('counts orders by status and leaves cancelled ones out of the money', async () => {
    const a = await seedVariant(prisma, { stock: 20, sellingPrice: 1000, name: 'Alpha' });
    const b = await seedVariant(prisma, { stock: 20, sellingPrice: 3000, name: 'Beta' });
    await http().post('/orders').send(validOrder(a.variantId, 3)).expect(201); // 3500
    await http().post('/orders').send({ ...validOrder(b.variantId, 1), wilayaId: 31 }).expect(201); // 3500
    await http().post('/orders').send({ ...validOrder(a.variantId, 5), wilayaId: 31 }).expect(201); // cancelled
    await http().patch('/orders/3/status').send({ status: 'cancelled' }).expect(200);

    const res = await http().get('/stats/overview').expect(200);
    expect(res.body).toMatchObject({ orders: 2, revenue: 7000, averageOrder: 3500, pendingOrders: 2 });
    expect(res.body.statusCounts).toMatchObject({ pending: 2, cancelled: 1 });
    expect(res.body.daily.at(-1)).toEqual({ date: today(), orders: 2, revenue: 7000 });
    expect(res.body.topProducts).toEqual([
      { name: 'Alpha', quantity: 3, revenue: 3000 },
      { name: 'Beta', quantity: 1, revenue: 3000 },
    ]);
    expect(res.body.topWilayas).toEqual([
      { wilayaId: 16, name: 'Alger', orders: 1 },
      { wilayaId: 31, name: 'Oran', orders: 1 },
    ]);
  });

  it('only looks at the asked period', async () => {
    const { variantId } = await seedVariant(prisma, { stock: 5 });
    await http().post('/orders').send(validOrder(variantId, 1)).expect(201);
    const past = await http().get('/stats/overview?from=2020-01-01&to=2020-01-03').expect(200);
    expect(past.body).toMatchObject({ orders: 0, from: '2020-01-01', to: '2020-01-03' });
    expect(past.body.daily).toHaveLength(3);
    // What waits for an admin is counted whatever the period.
    expect(past.body.pendingOrders).toBe(1);
    await http().get('/stats/overview?from=2026-02-01&to=2026-01-01').expect(400);
  });
});
