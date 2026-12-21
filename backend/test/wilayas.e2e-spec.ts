import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './helpers.js';

describe('Wilayas (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  });
  afterAll(async () => {
    await prisma.wilaya.update({ where: { id: 16 }, data: { homeFee: 0, deskFee: 0 } });
    await app.close();
  });

  it('lists the 69 wilayas in order, in French and Arabic', async () => {
    const res = await http().get('/wilayas').expect(200);
    expect(res.body).toHaveLength(69);
    expect(res.body[0]).toMatchObject({ id: 1, nameFr: 'Adrar', nameAr: 'أدرار' });
    expect(res.body[15]).toMatchObject({ id: 16, nameFr: 'Alger' });
    expect(res.body[68]).toMatchObject({ id: 69 });
  });

  it('sets the home and stop desk fees', async () => {
    const res = await http().patch('/wilayas/16').send({ homeFee: 600, deskFee: 400 }).expect(200);
    expect(res.body).toMatchObject({ id: 16, homeFee: 600, deskFee: 400 });
    await http().patch('/wilayas/16').send({ deskFee: 350 }).expect(200);
    const list = await http().get('/wilayas').expect(200);
    expect(list.body[15]).toMatchObject({ homeFee: 600, deskFee: 350 });
  });

  it('refuses a negative fee, an unknown field, and a wilaya that does not exist', async () => {
    await http().patch('/wilayas/16').send({ homeFee: -1 }).expect(400);
    await http().patch('/wilayas/16').send({ nameFr: 'X' }).expect(400);
    await http().patch('/wilayas/16').send({}).expect(400);
    await http().patch('/wilayas/70').send({ homeFee: 1 }).expect(404);
  });
});
