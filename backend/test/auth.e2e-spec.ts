import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { hashPassword } from '../src/auth/password.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, resetDatabase, seedVariant } from './helpers.js';

describe('Auth (e2e, real guard)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp({ realAuth: true }));
  });
  afterAll(() => app.close());
  beforeEach(async () => {
    await resetDatabase(prisma);
    await prisma.admin.create({
      data: {
        name: 'Sara',
        email: 'sara@example.com',
        passwordHash: await hashPassword('secret-pass-1'),
      },
    });
  });

  const login = (body: object) => http().post('/auth/login').send(body);
  const cookieOf = (res: request.Response) =>
    (res.headers['set-cookie'] as unknown as string[])[0].split(';')[0];

  it('signs in with an HttpOnly cookie and no password in the answer', async () => {
    const res = await login({ email: 'Sara@Example.com', password: 'secret-pass-1' }).expect(200);
    expect(res.body).toEqual({ id: 1, name: 'Sara', email: 'sara@example.com' });
    const setCookie = (res.headers['set-cookie'] as unknown as string[])[0];
    expect(setCookie).toMatch(/^admin_session=/);
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const wrong = await login({ email: 'sara@example.com', password: 'nope-nope' }).expect(401);
    const unknown = await login({ email: 'who@example.com', password: 'nope-nope' }).expect(401);
    expect(wrong.body).toEqual(unknown.body);
  });

  it('reads the signed-in admin and signs out', async () => {
    const cookie = cookieOf(await login({ email: 'sara@example.com', password: 'secret-pass-1' }));
    await http().get('/auth/me').set('Cookie', cookie).expect(200).expect({ id: 1, name: 'Sara', email: 'sara@example.com' });
    const out = await http().post('/auth/logout').set('Cookie', cookie).expect(204);
    expect((out.headers['set-cookie'] as unknown as string[])[0]).toMatch(/admin_session=;/);
  });

  it('locks every management route without a session', async () => {
    for (const path of ['/auth/me', '/admins', '/orders', '/customers', '/finance/summary', '/stats/overview']) {
      await http().get(path).expect(401);
    }
    await http().post('/products').send({}).expect(401);
    await http().patch('/wilayas/16').send({ homeFee: 1 }).expect(401);
  });

  it('refuses a forged cookie, and a cookie of a deleted admin', async () => {
    await http().get('/auth/me').set('Cookie', 'admin_session=1.forged').expect(401);
    const cookie = cookieOf(await login({ email: 'sara@example.com', password: 'secret-pass-1' }));
    await prisma.admin.deleteMany();
    await http().get('/auth/me').set('Cookie', cookie).expect(401);
  });

  describe('what the store may read without an account', () => {
    it('shows visible products only, and 404 for a hidden one', async () => {
      const shown = await seedVariant(prisma, { name: 'Shown' });
      const hidden = await seedVariant(prisma, { name: 'Hidden', isVisible: false });

      const list = await http().get('/products').expect(200);
      expect(list.body.data.map((p: { name: string }) => p.name)).toEqual(['Shown']);
      // Asking for hidden ones explicitly does not work either.
      const forced = await http().get('/products?visible=false').expect(200);
      expect(forced.body.data.map((p: { name: string }) => p.name)).toEqual(['Shown']);

      await http().get(`/products/${shown.productId}`).expect(200);
      await http().get(`/products/${hidden.productId}`).expect(404);
    });

    it('lets an admin see the hidden ones', async () => {
      const hidden = await seedVariant(prisma, { isVisible: false });
      const cookie = cookieOf(await login({ email: 'sara@example.com', password: 'secret-pass-1' }));
      await http().get(`/products/${hidden.productId}`).set('Cookie', cookie).expect(200);
      const list = await http().get('/products').set('Cookie', cookie).expect(200);
      expect(list.body.data).toHaveLength(1);
    });

    it('opens colors, sizes, wilayas, the stock check and the checkout', async () => {
      await http().get('/colors').expect(200);
      await http().get('/sizes').expect(200);
      const wilayas = await http().get('/wilayas').expect(200);
      expect(wilayas.body).toHaveLength(69);
      const { variantId } = await seedVariant(prisma);
      await http().post('/stock/check').send({ items: [{ variantId, quantity: 1 }] }).expect(200);
    });

    it('keeps product variants and images behind the sign-in', async () => {
      const { productId } = await seedVariant(prisma);
      await http().get(`/products/${productId}/variants`).expect(401);
      await http().get(`/products/${productId}/images`).expect(401);
    });
  });
});
