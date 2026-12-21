import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, resetDatabase } from './helpers.js';

describe('Settings (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const http = () => request(app.getHttpServer());
  const anonymous = () => http().get('/settings/public').set('x-test-anonymous', '1');

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  });
  beforeEach(() => resetDatabase(prisma));
  afterAll(async () => {
    await prisma.setting.update({
      where: { id: 1 },
      data: {
        rateUsd: 240, rateEur: 260, rateRmb: 33, defaultShipping: 0, defaultOtherFees: 0,
        defaultCurrency: 'DA', defaultMode: 'manual', defaultMargin: 30, defaultMultiplier: 2,
        defaultFormula: '',
      },
    });
    await app.close();
  });

  it('starts with the coupon earning switch off and the pricing defaults', async () => {
    const res = await http().get('/settings').expect(200);
    expect(res.body).toEqual({
      couponsEarning: false,
      rateUsd: 240,
      rateEur: 260,
      rateRmb: 33,
      defaultShipping: 0,
      defaultOtherFees: 0,
      defaultCurrency: 'DA',
      defaultMode: 'manual',
      defaultMargin: 30,
      defaultMultiplier: 2,
      defaultFormula: '',
    });
  });

  it('changes only the fields sent, shared by the next read', async () => {
    const res = await http()
      .patch('/settings')
      .send({ rateUsd: 245.5, defaultMode: 'formula', defaultFormula: ' cost * 1.6 + shipping ', couponsEarning: true })
      .expect(200);
    expect(res.body).toMatchObject({
      rateUsd: 245.5,
      rateEur: 260,
      defaultMode: 'formula',
      defaultFormula: 'cost * 1.6 + shipping',
      couponsEarning: true,
    });
    expect((await http().get('/settings').expect(200)).body).toEqual(res.body);
  });

  it.each([
    [{}],
    [{ rateUsd: 0 }],
    [{ defaultShipping: 1.5 }],
    [{ defaultShipping: -1 }],
    [{ defaultCurrency: 'GBP' }],
    [{ defaultMode: 'free' }],
    [{ defaultMargin: -5 }],
    [{ defaultMultiplier: 0 }],
    [{ couponsEarning: 'yes' }],
    [{ id: 2 }],
  ])('rejects %j', async (patch) => {
    await http().patch('/settings').send(patch).expect(400);
  });

  it('shows visitors the switch and nothing else', async () => {
    expect((await anonymous().expect(200)).body).toEqual({ couponsEarning: false });
    await http().patch('/settings').send({ couponsEarning: true }).expect(200);
    expect((await anonymous().expect(200)).body).toEqual({ couponsEarning: true });
  });

  it('keeps the full settings for admins', async () => {
    await http().get('/settings').set('x-test-anonymous', '1').expect(403);
    await http().patch('/settings').set('x-test-anonymous', '1').send({ couponsEarning: true }).expect(403);
  });
});
