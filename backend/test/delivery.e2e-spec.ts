import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { FakeDeliveryCarrier } from './fake-delivery-carrier.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './helpers.js';

describe('Delivery (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let carrier: FakeDeliveryCarrier;
  const http = () => ({
    get: (url: string) => request(app.getHttpServer()).get(url).set('x-test-anonymous', '1'),
  });

  beforeAll(async () => {
    ({ app, prisma, carrier } = await createTestApp());
    await prisma.wilaya.updateMany({ where: { id: { in: [1, 16, 31, 40] } }, data: { homeFee: 0, deskFee: 0 } });
    await prisma.wilaya.update({ where: { id: 16 }, data: { homeFee: 600, deskFee: 400 } });
    await prisma.wilaya.update({ where: { id: 31 }, data: { homeFee: 700, deskFee: 0 } });
    await prisma.wilaya.update({ where: { id: 40 }, data: { homeFee: 800, deskFee: 500 } });
    carrier.served = [
      { id: 1, home: true, desk: true },
      { id: 16, home: true, desk: true },
      { id: 31, home: true, desk: true },
      { id: 40, home: false, desk: true },
    ];
    carrier.communeList.set(16, [
      { id: '2', name: 'Hydra' },
      { id: '1', name: 'Bab Ezzouar' },
    ]);
    carrier.desks.set(16, [{ id: 'D16', name: 'Bureau Alger', address: '1 rue X', phone: '0550000000' }]);
  });
  afterAll(async () => {
    await prisma.wilaya.updateMany({ where: { id: { in: [1, 16, 31, 40] } }, data: { homeFee: 0, deskFee: 0 } });
    await app.close();
  });
  afterEach(() => carrier.reset());

  it('offers a mode only when the carrier serves it and our fee is set', async () => {
    const res = await http().get('/delivery/wilayas').expect(200);
    expect(res.body).toEqual([
      { id: 16, nameFr: 'Alger', nameAr: 'الجزائر', homeFee: 600, deskFee: 400, reducedHomeFee: 200 },
      { id: 31, nameFr: 'Oran', nameAr: 'وهران', homeFee: 700, deskFee: null, reducedHomeFee: 350 },
      { id: 40, nameFr: 'Khenchela', nameAr: 'خنشلة', homeFee: null, deskFee: 500, reducedHomeFee: null },
    ]);
  });

  it('lists the deliverable communes sorted by name', async () => {
    const res = await http().get('/delivery/wilayas/16/communes').expect(200);
    expect(res.body).toEqual([
      { id: '1', name: 'Bab Ezzouar' },
      { id: '2', name: 'Hydra' },
    ]);
  });

  it('lists the stop desks of a wilaya', async () => {
    const res = await http().get('/delivery/wilayas/16/stop-desks').expect(200);
    expect(res.body).toEqual([
      { id: 'D16', name: 'Bureau Alger', address: '1 rue X', phone: '0550000000' },
    ]);
  });

  it('answers 503 on all three when the carrier is not available', async () => {
    carrier.failing = true;
    await http().get('/delivery/wilayas').expect(503);
    await http().get('/delivery/wilayas/16/communes').expect(503);
    const res = await http().get('/delivery/wilayas/16/stop-desks').expect(503);
    expect(res.body.message).toEqual(expect.any(String));
  });
});
