import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, resetDatabase } from './helpers.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';

describe('Colors (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const http = () => request(app.getHttpServer());
  const red = { nameAr: 'أحمر', nameFr: 'Rouge', hex: '#FF0000', family: 'red' };

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  });
  beforeEach(() => resetDatabase(prisma));
  afterAll(() => app.close());

  it('needs a basic color from the fixed list', async () => {
    const { family: _family, ...noFamily } = red;
    await http().post('/colors').send(noFamily).expect(400);
    await http().post('/colors').send({ ...red, family: 'turquoise' }).expect(400);
    await http().post('/colors').send(red).expect(201);
    await http().patch('/colors/1').send({ family: 'pink' }).expect(200);
    expect((await http().get('/colors/1').expect(200)).body.family).toBe('pink');
  });

  it('creates, reads, lists, updates and deletes a color', async () => {
    const created = await http().post('/colors').send(red).expect(201);
    expect(created.body).toEqual({ id: 1, ...red });

    await http().get('/colors/1').expect(200).expect(created.body);
    const list = await http().get('/colors').expect(200);
    expect(list.body).toEqual([created.body]);

    const updated = await http()
      .patch('/colors/1')
      .send({ hex: '#00ff00' })
      .expect(200);
    expect(updated.body).toEqual({ id: 1, ...red, hex: '#00FF00' });

    await http().delete('/colors/1').expect(204);
    await http().get('/colors/1').expect(404);
  });

  it('lists colors by id', async () => {
    await http().post('/colors').send(red).expect(201);
    await http()
      .post('/colors')
      .send({ nameAr: 'أزرق', nameFr: 'Bleu', hex: '#0000FF', family: 'blue' })
      .expect(201);
    const list = await http().get('/colors').expect(200);
    expect(list.body.map((c: { id: number }) => c.id)).toEqual([1, 2]);
  });

  it('returns 400 with field errors for bad input', async () => {
    const res = await http()
      .post('/colors')
      .send({ ...red, hex: 'red' })
      .expect(400);
    expect(res.body).toMatchObject({
      statusCode: 400,
      message: 'Validation failed',
      errors: [{ path: 'hex' }],
    });
    await http().patch('/colors/1').send({}).expect(400);
    await http().get('/colors/abc').expect(400);
    await http().get('/colors/0').expect(400);
  });

  it('returns 409 for a duplicate name or hex', async () => {
    await http().post('/colors').send(red).expect(201);
    await http()
      .post('/colors')
      .send({ ...red, nameFr: 'Autre', hex: '#111111' })
      .expect(409);
    await http()
      .post('/colors')
      .send({ ...red, nameAr: 'آخر', hex: '#111111' })
      .expect(409);
    await http()
      .post('/colors')
      .send({ nameAr: 'آخر', nameFr: 'Autre', hex: '#ff0000', family: 'red' })
      .expect(409);
  });

  it('returns 409 when an update duplicates another color', async () => {
    await http().post('/colors').send(red).expect(201);
    await http()
      .post('/colors')
      .send({ nameAr: 'أزرق', nameFr: 'Bleu', hex: '#0000FF', family: 'blue' })
      .expect(201);
    await http().patch('/colors/2').send({ nameFr: 'Rouge' }).expect(409);
  });

  it('returns 404 for a missing color', async () => {
    await http().get('/colors/99').expect(404);
    await http().patch('/colors/99').send({ nameFr: 'X' }).expect(404);
    await http().delete('/colors/99').expect(404);
  });

  it('blocks deleting a color used by a variant', async () => {
    await http().post('/colors').send(red).expect(201);
    await prisma.size.create({
      data: { name: 3, maxName: 3, unitName: 'years', order: 1 },
    });
    await prisma.product.create({
      data: {
        id: 1,
        barcode: 100000001,
        name: 'T',
        description: 'D',
        purchasePrice: 1,
        sellingPrice: 2,
        gender: 'boy',
        variants: {
          create: { sizeId: 1, colorId: 1, barcode: 100000001001, stock: 1 },
        },
      },
    });
    await http().delete('/colors/1').expect(409);
    await http().get('/colors/1').expect(200);
  });

  it('deletes a color used only by an image and clears the image link', async () => {
    await http().post('/colors').send(red).expect(201);
    await prisma.product.create({
      data: {
        id: 1,
        barcode: 100000001,
        name: 'T',
        description: 'D',
        purchasePrice: 1,
        sellingPrice: 2,
        gender: 'boy',
        images: { create: { colorId: 1, path: 'products/1/a', isMain: true } },
      },
    });
    await http().delete('/colors/1').expect(204);
    const image = await prisma.image.findFirstOrThrow();
    expect(image.colorId).toBeNull();
  });
});
