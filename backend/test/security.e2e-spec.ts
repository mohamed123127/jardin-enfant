import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { hashPassword } from '../src/auth/password.js';
import { createTestApp, resetDatabase, seedVariant, validOrder } from './helpers.js';

const KEY = 'k'.repeat(40);

describe('Security (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const http = () => request(app.getHttpServer());
  // Each test speaks from its own address, so the counters never mix.
  let ipCounter = 0;
  const nextIp = () => `203.0.113.${++ipCounter}`;

  beforeAll(async () => {
    process.env.RATE_LIMIT = 'on';
    process.env.INTERNAL_API_KEY = KEY;
    ({ app, prisma } = await createTestApp({ realAuth: true }));
    await prisma.wilaya.update({ where: { id: 16 }, data: { homeFee: 600, deskFee: 400 } });
  });
  afterAll(async () => {
    process.env.RATE_LIMIT = 'off';
    delete process.env.INTERNAL_API_KEY;
    await prisma.wilaya.update({ where: { id: 16 }, data: { homeFee: 0, deskFee: 0 } });
    await app.close();
  });
  beforeEach(async () => {
    await resetDatabase(prisma);
  });

  it('sends security headers and hides the framework', async () => {
    const res = await http().get('/colors').set('X-Forwarded-For', nextIp()).expect(200);
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
  });

  it('bans an address that keeps probing for WordPress and PHP files', async () => {
    const ip = nextIp();
    for (const path of ['/wp-login.php', '/.env', '/wp-admin/x', '/xmlrpc.php', '/a.php']) {
      await http().get(path).set('X-Forwarded-For', ip).expect(404);
    }
    await http().get('/wp-includes/about.php').set('X-Forwarded-For', ip).expect(404);
    // Banned now, even on a real route.
    await http().get('/colors').set('X-Forwarded-For', ip).expect(403);
    // Another visitor is not affected.
    await http().get('/colors').set('X-Forwarded-For', nextIp()).expect(200);
  });

  it('limits coupon guessing per address', async () => {
    const ip = nextIp();
    const guess = () =>
      http().post('/coupons/check').set('X-Forwarded-For', ip).send({ code: 'ABC234' });
    for (let i = 0; i < 20; i++) await guess().expect(200);
    await guess().expect(429);
  });

  it('limits password guessing per address', async () => {
    await prisma.admin.create({
      data: { name: 'A', email: 'a@example.com', passwordHash: await hashPassword('right-password') },
    });
    const ip = nextIp();
    const attempt = () =>
      http()
        .post('/auth/login')
        .set('X-Forwarded-For', ip)
        .send({ email: 'a@example.com', password: 'wrong-password' });
    for (let i = 0; i < 10; i++) await attempt().expect(401);
    const blocked = await attempt().expect(429);
    expect(blocked.body).toMatchObject({ statusCode: 429, error: 'Too Many Requests' });
    expect(blocked.headers['retry-after']).toBeDefined();
  });

  it('ignores a forwarded client IP without the internal key', async () => {
    const ip = nextIp();
    const attempt = (spoofed: string) =>
      http()
        .post('/auth/login')
        .set('X-Forwarded-For', ip)
        .set('x-client-ip', spoofed)
        .send({ email: 'nobody@example.com', password: 'whatever-password' });
    for (let i = 0; i < 10; i++) await attempt(`198.51.100.${i}`).expect(401);
    await attempt('198.51.100.99').expect(429);
  });

  it('counts store calls against the visitor the store forwards, not the store server', async () => {
    const storeServer = nextIp();
    const attempt = (visitor: string) =>
      http()
        .post('/auth/login')
        .set('X-Forwarded-For', storeServer)
        .set('x-internal-key', KEY)
        .set('x-client-ip', visitor)
        .send({ email: 'nobody@example.com', password: 'whatever-password' });
    for (let i = 0; i < 10; i++) await attempt('198.51.100.1').expect(401);
    await attempt('198.51.100.1').expect(429);
    // A second shopper behind the same store server still gets through.
    await attempt('198.51.100.2').expect(401);
  });

  it('caps the orders one phone number can place in a day', async () => {
    const { variantId } = await seedVariant(prisma, { stock: 50 });
    const ip = nextIp();
    for (let i = 0; i < 5; i++) {
      await http().post('/orders').set('X-Forwarded-For', ip).send(validOrder(variantId)).expect(201);
    }
    const res = await http()
      .post('/orders')
      .set('X-Forwarded-For', ip)
      .send(validOrder(variantId))
      .expect(429);
    expect(res.body.message).toMatch(/phone/);
  });

  it('never shows the purchase price to visitors', async () => {
    const { productId } = await seedVariant(prisma);
    const list = await http().get('/products').set('X-Forwarded-For', nextIp()).expect(200);
    expect(list.body.data[0]).not.toHaveProperty('purchasePrice');
    expect(list.body.data[0]).toHaveProperty('sellingPrice');
    const one = await http().get(`/products/${productId}`).set('X-Forwarded-For', nextIp()).expect(200);
    expect(one.body).not.toHaveProperty('purchasePrice');
  });

  it('reports health with a database check', async () => {
    await http().get('/health').expect(200, { status: 'ok' });
  });
});
