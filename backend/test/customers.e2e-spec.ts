import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, resetDatabase, seedVariant, validOrder } from './helpers.js';

describe('Customers (e2e)', () => {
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

  it('groups orders by phone number, named as in the latest order', async () => {
    const { variantId } = await seedVariant(prisma, { stock: 20 });
    const order = (extra: object) => http().post('/orders').send({ ...validOrder(variantId), ...extra }).expect(201);
    await order({ customerName: 'Amina', phone: '0550000001' });
    await order({ customerName: 'Amina B.', phone: '+213 550 00 00 01', wilayaId: 31 });
    await order({ customerName: 'Karim', phone: '0770000002' });
    for (const id of [1, 2]) {
      await http().patch(`/orders/${id}/status`).send({ status: 'confirmed' }).expect(200);
    }
    await http().patch('/orders/1/status').send({ status: 'shipped' }).expect(200);
    await http().patch('/orders/1/status').send({ status: 'delivered' }).expect(200);
    const delivered = await http().get('/orders/1').expect(200);

    const res = await http().get('/customers').expect(200);
    expect(res.body.meta.total).toBe(2);
    // Latest activity first.
    expect(res.body.data.map((c: { phone: string }) => c.phone)).toEqual(['0770000002', '0550000001']);
    expect(res.body.data[1]).toMatchObject({
      name: 'Amina B.', wilayaId: 31, wilayaFr: 'Oran', orders: 2, delivered: 1, spent: delivered.body.total,
    });
    expect(res.body.data[0]).toMatchObject({ name: 'Karim', orders: 1, delivered: 0, spent: 0 });
  });

  it('searches by name or phone, and pages', async () => {
    const { variantId } = await seedVariant(prisma, { stock: 20 });
    for (const [name, phone] of [['Amina', '0550000001'], ['Karim', '0770000002'], ['Yacine', '0660000003']]) {
      await http().post('/orders').send({ ...validOrder(variantId), customerName: name, phone }).expect(201);
    }
    const byName = await http().get('/customers?search=kar').expect(200);
    expect(byName.body.data.map((c: { name: string }) => c.name)).toEqual(['Karim']);
    expect(byName.body.meta.total).toBe(1);
    const byPhone = await http().get('/customers?search=0660').expect(200);
    expect(byPhone.body.data.map((c: { name: string }) => c.name)).toEqual(['Yacine']);
    const page2 = await http().get('/customers?pageSize=2&page=2').expect(200);
    expect(page2.body.data).toHaveLength(1);
    expect(page2.body.meta).toMatchObject({ total: 3, totalPages: 2 });
  });

  it('is empty before the first order', async () => {
    const res = await http().get('/customers').expect(200);
    expect(res.body).toMatchObject({ data: [], meta: { total: 0 } });
  });
});
