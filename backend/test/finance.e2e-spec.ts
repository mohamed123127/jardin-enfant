import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, resetDatabase, seedVariant, validOrder } from './helpers.js';

describe('Finance (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    await prisma.wilaya.update({ where: { id: 16 }, data: { homeFee: 600 } });
  });
  afterAll(async () => {
    await prisma.wilaya.update({ where: { id: 16 }, data: { homeFee: 0 } });
    await app.close();
  });
  beforeEach(() => resetDatabase(prisma));

  const expense = { type: 'expense', category: 'Ads', amount: 1500, date: '2026-03-10' };

  describe('transactions', () => {
    it('creates, lists, updates and deletes one', async () => {
      const created = await http().post('/finance/transactions').send({ ...expense, note: 'Instagram' }).expect(201);
      expect(created.body).toMatchObject({ id: 1, ...expense, note: 'Instagram' });

      const list = await http().get('/finance/transactions').expect(200);
      expect(list.body.data).toHaveLength(1);
      expect(list.body.data[0].date).toBe('2026-03-10');

      const updated = await http().patch('/finance/transactions/1').send({ amount: 2000, date: '2026-03-11' }).expect(200);
      expect(updated.body).toMatchObject({ amount: 2000, date: '2026-03-11' });
      await http().delete('/finance/transactions/1').expect(204);
      await http().delete('/finance/transactions/1').expect(404);
    });

    it('refuses bad input', async () => {
      await http().post('/finance/transactions').send({ ...expense, amount: 0 }).expect(400);
      await http().post('/finance/transactions').send({ ...expense, amount: 1.5 }).expect(400);
      await http().post('/finance/transactions').send({ ...expense, type: 'gift' }).expect(400);
      await http().post('/finance/transactions').send({ ...expense, date: '2026-02-30' }).expect(400);
      await http().post('/finance/transactions').send({ ...expense, category: '  ' }).expect(400);
      await http().patch('/finance/transactions/1').send({}).expect(400);
    });

    it('filters by type and by period, newest first', async () => {
      for (const t of [
        expense,
        { ...expense, date: '2026-04-01', amount: 10 },
        { type: 'income', category: 'Refund', amount: 500, date: '2026-03-20' },
      ]) await http().post('/finance/transactions').send(t).expect(201);

      const all = await http().get('/finance/transactions').expect(200);
      expect(all.body.data.map((t: { date: string }) => t.date)).toEqual(['2026-04-01', '2026-03-20', '2026-03-10']);
      const incomes = await http().get('/finance/transactions?type=income').expect(200);
      expect(incomes.body.data).toHaveLength(1);
      const march = await http().get('/finance/transactions?from=2026-03-01&to=2026-03-31').expect(200);
      expect(march.body.data).toHaveLength(2);
      await http().get('/finance/transactions?from=2026-04-01&to=2026-03-01').expect(400);
    });
  });

  describe('summary', () => {
    const deliver = async (variantId: number, quantity: number) => {
      const id = (await http().post('/orders').send(validOrder(variantId, quantity)).expect(201)).body.id;
      for (const status of ['confirmed', 'shipped', 'delivered']) {
        await http().patch(`/orders/${id}/status`).send({ status }).expect(200);
      }
      return id;
    };

    it('is all zeros with nothing in it', async () => {
      const res = await http().get('/finance/summary').expect(200);
      expect(res.body).toMatchObject({ deliveredOrders: 0, revenue: 0, costOfGoods: 0, profit: 0, expensesByCategory: [] });
    });

    it('counts delivered orders only, with the cost copied on each line', async () => {
      const { variantId } = await seedVariant(prisma, { stock: 20, sellingPrice: 2000, purchasePrice: 1200 });
      await deliver(variantId, 2);
      // Placed but not delivered, and a delivered one that came back: no sale.
      await http().post('/orders').send(validOrder(variantId, 1)).expect(201);
      const returned = await deliver(variantId, 1);
      await http().patch(`/orders/${returned}/status`).send({ status: 'returned' }).expect(200);

      await http().post('/finance/transactions').send(expense).expect(201);
      await http().post('/finance/transactions').send({ type: 'income', category: 'Other', amount: 300, date: '2026-03-12' }).expect(201);

      const res = await http().get('/finance/summary').expect(200);
      expect(res.body).toMatchObject({
        deliveredOrders: 1,
        revenue: 4000,
        costOfGoods: 2400,
        grossProfit: 1600,
        deliveryFees: 600,
        otherIncome: 300,
        expenses: 1500,
        // 4000 - 2400 + 300 - 1500. The 600 delivery fee is not profit.
        profit: 400,
        expensesByCategory: [{ category: 'Ads', amount: 1500 }],
      });
    });

    it('lists each delivered order of the period as one line', async () => {
      const { variantId } = await seedVariant(prisma, { stock: 20, sellingPrice: 2000, purchasePrice: 1200 });
      const id = await deliver(variantId, 2);
      await http().post('/orders').send(validOrder(variantId, 1)).expect(201);
      const res = await http().get('/finance/sales').expect(200);
      expect(res.body.meta.total).toBe(1);
      expect(res.body.data[0]).toMatchObject({ id, revenue: 4000, costOfGoods: 2400, profit: 1600, deliveryFee: 600 });
      const old = await http().get('/finance/sales?from=2020-01-01&to=2020-12-31').expect(200);
      expect(old.body.data).toEqual([]);
    });

    it('keeps the cost of an order even if the product price changes later', async () => {
      const { variantId, productId } = await seedVariant(prisma, { stock: 5, sellingPrice: 2000, purchasePrice: 1200 });
      await deliver(variantId, 1);
      await http().patch(`/products/${productId}`).send({ purchasePrice: 9999, sellingPrice: 20000 }).expect(200);
      const res = await http().get('/finance/summary').expect(200);
      expect(res.body).toMatchObject({ revenue: 2000, costOfGoods: 1200 });
    });

    it('limits transactions to the period', async () => {
      await http().post('/finance/transactions').send(expense).expect(201);
      await http().post('/finance/transactions').send({ ...expense, date: '2026-05-01', amount: 7 }).expect(201);
      const march = await http().get('/finance/summary?from=2026-03-01&to=2026-03-31').expect(200);
      expect(march.body).toMatchObject({ expenses: 1500, from: '2026-03-01', to: '2026-03-31' });
      const all = await http().get('/finance/summary').expect(200);
      expect(all.body.expenses).toBe(1507);
      // A delivery today is outside an old period.
      const { variantId } = await seedVariant(prisma, { stock: 5 });
      await deliver(variantId, 1);
      const old = await http().get('/finance/summary?from=2020-01-01&to=2020-12-31').expect(200);
      expect(old.body.revenue).toBe(0);
      await http().get('/finance/summary?from=bad').expect(400);
    });
  });
});
