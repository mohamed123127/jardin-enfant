import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, resetDatabase } from './helpers.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';

describe('Groups (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const http = () => request(app.getHttpServer());
  const sets = { nameAr: 'طقم', nameFr: 'Ensemble' };
  const product = {
    name: 'Robe',
    purchasePrice: 1000,
    sellingPrice: 2000,
    gender: 'girl',
  };

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  });
  beforeEach(() => resetDatabase(prisma));
  afterAll(() => app.close());

  it('creates, lists, renames and deletes a group', async () => {
    const created = await http().post('/groups').send(sets).expect(201);
    expect(created.body).toEqual({ id: 1, ...sets });
    expect((await http().get('/groups').expect(200)).body).toEqual([created.body]);
    await http().post('/groups').send(sets).expect(409);
    await http().patch('/groups/1').send({ nameFr: 'Ensembles' }).expect(200);
    await http().post('/groups').send({ nameFr: '' }).expect(400);
    await http().delete('/groups/1').expect(204);
    await http().get('/groups/1').expect(404);
  });

  it('puts a product in several groups and changes them', async () => {
    await http().post('/groups').send(sets).expect(201);
    await http().post('/groups').send({ nameAr: 'فستان', nameFr: 'Robe' }).expect(201);
    const created = await http().post('/products').send({ ...product, groupIds: [1, 2, 2] }).expect(201);
    expect(created.body.groupIds.sort()).toEqual([1, 2]);

    const updated = await http().patch(`/products/${created.body.id}`).send({ groupIds: [2] }).expect(200);
    expect(updated.body.groupIds).toEqual([2]);
    // Left out: untouched.
    const renamed = await http().patch(`/products/${created.body.id}`).send({ name: 'Robe 2' }).expect(200);
    expect(renamed.body.groupIds).toEqual([2]);

    const list = (await http().get('/products').expect(200)).body;
    expect(list.data[0].groupIds).toEqual([2]);
    const none = await http().patch(`/products/${created.body.id}`).send({ groupIds: [] }).expect(200);
    expect(none.body.groupIds).toEqual([]);
  });

  it('refuses an unknown group, and deleting a group keeps the product', async () => {
    await http().post('/products').send({ ...product, groupIds: [9] }).expect(400);
    await http().post('/groups').send(sets).expect(201);
    const created = await http().post('/products').send({ ...product, groupIds: [1] }).expect(201);
    await http().delete('/groups/1').expect(204);
    const after = await http().get(`/products/${created.body.id}`).expect(200);
    expect(after.body.groupIds).toEqual([]);
  });

  it('keeps the changes private but the list public', async () => {
    await http().get('/groups').set('X-Test-Anonymous', '1').expect(200);
    await http().post('/groups').set('X-Test-Anonymous', '1').send(sets).expect(403);
  });
});
