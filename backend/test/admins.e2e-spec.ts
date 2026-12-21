import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, resetDatabase, TEST_ADMIN } from './helpers.js';

describe('Admins (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const http = () => request(app.getHttpServer());
  const sara = { name: 'Sara', email: 'Sara@Example.com', password: 'long-enough-1' };

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  });
  afterAll(() => app.close());
  beforeEach(() => resetDatabase(prisma));

  it('creates an admin without ever returning the password', async () => {
    const res = await http().post('/admins').send(sara).expect(201);
    expect(res.body).toMatchObject({ id: 1, name: 'Sara', email: 'sara@example.com' });
    expect(JSON.stringify(res.body)).not.toMatch(/password/i);
    const list = await http().get('/admins').expect(200);
    expect(JSON.stringify(list.body)).not.toMatch(/password|hash/i);
  });

  it('refuses a short password, a bad email and a duplicate email', async () => {
    await http().post('/admins').send({ ...sara, password: 'short' }).expect(400);
    await http().post('/admins').send({ ...sara, email: 'nope' }).expect(400);
    await http().post('/admins').send(sara).expect(201);
    await http().post('/admins').send(sara).expect(409);
  });

  it('changes the name and the password', async () => {
    await http().post('/admins').send(sara).expect(201);
    const before = await prisma.admin.findUniqueOrThrow({ where: { id: 1 } });
    await http().patch('/admins/1').send({ name: 'Sara B.' }).expect(200);
    const same = await prisma.admin.findUniqueOrThrow({ where: { id: 1 } });
    expect(same.name).toBe('Sara B.');
    expect(same.passwordHash).toBe(before.passwordHash);
    await http().patch('/admins/1').send({ password: 'another-pass-2' }).expect(200);
    const changed = await prisma.admin.findUniqueOrThrow({ where: { id: 1 } });
    expect(changed.passwordHash).not.toBe(before.passwordHash);
    await http().patch('/admins/1').send({}).expect(400);
    await http().patch('/admins/99').send({ name: 'X' }).expect(404);
  });

  it('deletes another admin but never yourself', async () => {
    const me = await prisma.admin.create({ data: { name: 'Me', email: 'me@example.com', passwordHash: 'x' } });
    const other = await http().post('/admins').send(sara).expect(201);
    expect(me.id).toBe(TEST_ADMIN.id);
    await http().delete(`/admins/${me.id}`).expect(400);
    await http().delete(`/admins/${other.body.id}`).expect(204);
    await http().delete(`/admins/${other.body.id}`).expect(404);
  });
});
