import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import type { FakeImageStorage } from './fake-image-storage.js';
import { createTestApp, resetDatabase } from './helpers.js';

describe('Images (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let storage: FakeImageStorage;
  const http = () => request(app.getHttpServer());
  const url = (productId = 1) => `/products/${productId}/images`;
  const productBody = {
    name: 'T',
    description: 'D',
    purchasePrice: 1,
    sellingPrice: 2,
    gender: 'girl',
  };

  beforeAll(async () => {
    ({ app, prisma, storage } = await createTestApp());
  });
  afterAll(() => app.close());

  beforeEach(async () => {
    await resetDatabase(prisma);
    storage.files.clear();
    storage.links = [];
    storage.failing = false;
    await http().post('/products').send(productBody).expect(201);
    await prisma.color.create({
      data: { nameAr: 'أحمر', nameFr: 'Rouge', hex: '#FF0000' },
    });
  });

  /** Asks for a link, "uploads" the file, and saves the image. */
  async function addImage(
    extra: Record<string, unknown> = {},
    productId = 1,
    status = 201,
  ) {
    const link = await http()
      .post(`${url(productId)}/upload-link`)
      .expect(200);
    storage.files.add(link.body.path);
    return http()
      .post(url(productId))
      .send({ path: link.body.path, ...extra })
      .expect(status);
  }

  describe('upload link', () => {
    it('gives a signed upload for a new file in the product folder', async () => {
      const res = await http().post(`${url()}/upload-link`).expect(200);
      expect(res.body.path).toMatch(/^products\/1\/[0-9a-f-]{36}$/);
      expect(res.body).toMatchObject({
        uploadUrl: 'https://upload.test/image',
        fields: { public_id: res.body.path, overwrite: 'false' },
      });
    });

    it('gives a different file name each time', async () => {
      const a = await http().post(`${url()}/upload-link`).expect(200);
      const b = await http().post(`${url()}/upload-link`).expect(200);
      expect(a.body.path).not.toBe(b.body.path);
    });

    it('returns 404 for a missing product', async () => {
      await http()
        .post(`${url(99)}/upload-link`)
        .expect(404);
      expect(storage.links).toEqual([]);
    });
  });

  describe('create', () => {
    it('saves the path, with no color and not main by default', async () => {
      const res = await addImage({}, 1, 201);
      expect(res.body).toMatchObject({
        id: 1,
        productId: 1,
        colorId: null,
        isMain: false,
      });
      expect(res.body.path).toMatch(/^products\/1\//);
    });

    it('links a color and sets the main image', async () => {
      const res = await addImage({ colorId: 1, isMain: true }, 1, 201);
      expect(res.body).toMatchObject({ colorId: 1, isMain: true });
    });

    it('unsets the old main image when a new one is main', async () => {
      const first = await addImage({ isMain: true }, 1, 201);
      const second = await addImage({ isMain: true }, 1, 201);
      const list = await http().get(url()).expect(200);
      expect(
        list.body.find((i: { id: number }) => i.id === first.body.id).isMain,
      ).toBe(false);
      expect(
        list.body.find((i: { id: number }) => i.id === second.body.id).isMain,
      ).toBe(true);
    });

    it('keeps the main image of another product', async () => {
      await http().post('/products').send(productBody).expect(201);
      await addImage({ isMain: true }, 1, 201);
      await addImage({ isMain: true }, 2, 201);
      expect(await prisma.image.count({ where: { isMain: true } })).toBe(2);
    });

    it("refuses a path that is not from this product's upload link", async () => {
      const link = await http()
        .post(`${url(1)}/upload-link`)
        .expect(200);
      storage.files.add(link.body.path);
      await http()
        .post(url())
        .send({ path: 'products/2/' + link.body.path.split('/')[2] })
        .expect(400);
      await http().post(url()).send({ path: 'somewhere/else' }).expect(400);
      await http().post(url()).send({ path: 'products/1/../../x' }).expect(400);
    });

    it('refuses a path whose file was never uploaded', async () => {
      const link = await http().post(`${url()}/upload-link`).expect(200);
      const res = await http()
        .post(url())
        .send({ path: link.body.path })
        .expect(400);
      expect(res.body.errors).toEqual([
        { path: 'path', message: 'The file is not in the image storage' },
      ]);
      expect(await prisma.image.count()).toBe(0);
    });

    it('refuses the same file twice', async () => {
      const link = await http().post(`${url()}/upload-link`).expect(200);
      storage.files.add(link.body.path);
      await http().post(url()).send({ path: link.body.path }).expect(201);
      await http().post(url()).send({ path: link.body.path }).expect(409);
    });

    it('returns 400 for a missing color and for bad input', async () => {
      const res = await addImage({ colorId: 99 }, 1, 400);
      expect(res.body.errors).toEqual([
        { path: 'colorId', message: 'Color 99 not found' },
      ]);
      await http().post(url()).send({}).expect(400);
      await http().post(url()).send({ path: 'x', isMain: 'yes' }).expect(400);
      await http().post(url()).send({ path: 'x', productId: 2 }).expect(400);
    });

    it('returns 404 for a missing product and 502 when the storage is down', async () => {
      await http().post(url(99)).send({ path: 'products/99/x' }).expect(404);
      const link = await http().post(`${url()}/upload-link`).expect(200);
      storage.failing = true;
      await http().post(url()).send({ path: link.body.path }).expect(502);
      expect(await prisma.image.count()).toBe(0);
    });
  });

  describe('list', () => {
    it('lists the images of one product', async () => {
      await http().post('/products').send(productBody).expect(201);
      await addImage({}, 1, 201);
      await addImage({}, 1, 201);
      await addImage({}, 2, 201);
      expect((await http().get(url(1)).expect(200)).body).toHaveLength(2);
      expect((await http().get(url(2)).expect(200)).body).toHaveLength(1);
    });

    it('is empty without images and 404 for a missing product', async () => {
      await http().get(url()).expect(200).expect([]);
      await http().get(url(99)).expect(404);
    });
  });

  describe('update', () => {
    it('changes and clears the color', async () => {
      const image = await addImage({}, 1, 201);
      const set = await http()
        .patch(`${url()}/${image.body.id}`)
        .send({ colorId: 1 })
        .expect(200);
      expect(set.body.colorId).toBe(1);
      const cleared = await http()
        .patch(`${url()}/${image.body.id}`)
        .send({ colorId: null })
        .expect(200);
      expect(cleared.body.colorId).toBeNull();
    });

    it('moves the main image', async () => {
      const first = await addImage({ isMain: true }, 1, 201);
      const second = await addImage({}, 1, 201);
      await http()
        .patch(`${url()}/${second.body.id}`)
        .send({ isMain: true })
        .expect(200);
      const list = (await http().get(url()).expect(200)).body;
      expect(
        list
          .filter((i: { isMain: boolean }) => i.isMain)
          .map((i: { id: number }) => i.id),
      ).toEqual([second.body.id]);
      expect(first.body.id).not.toBe(second.body.id);
    });

    it('keeps the main image when it is set main again', async () => {
      const image = await addImage({ isMain: true }, 1, 201);
      const res = await http()
        .patch(`${url()}/${image.body.id}`)
        .send({ isMain: true })
        .expect(200);
      expect(res.body.isMain).toBe(true);
    });

    it('can unset the main image', async () => {
      const image = await addImage({ isMain: true }, 1, 201);
      await http()
        .patch(`${url()}/${image.body.id}`)
        .send({ isMain: false })
        .expect(200);
      expect(await prisma.image.count({ where: { isMain: true } })).toBe(0);
    });

    it('rejects the path, an empty body and a missing color', async () => {
      const image = await addImage({}, 1, 201);
      await http()
        .patch(`${url()}/${image.body.id}`)
        .send({ path: 'products/1/other' })
        .expect(400);
      await http().patch(`${url()}/${image.body.id}`).send({}).expect(400);
      await http()
        .patch(`${url()}/${image.body.id}`)
        .send({ colorId: 99 })
        .expect(400);
    });

    it('returns 404 for a missing image or one of another product, and keeps the main image', async () => {
      const image = await addImage({ isMain: true }, 1, 201);
      await http().patch(`${url()}/99`).send({ isMain: true }).expect(404);
      await http()
        .patch(`${url(99)}/${image.body.id}`)
        .send({ isMain: true })
        .expect(404);
      expect(await prisma.image.count({ where: { isMain: true } })).toBe(1);
    });
  });

  describe('order', () => {
    const ids = (list: { id: number }[]) => list.map((i) => i.id);

    it('puts new images at the end', async () => {
      const a = await addImage();
      const b = await addImage();
      const c = await addImage();
      expect([a, b, c].map((r) => r.body.position)).toEqual([0, 1, 2]);
      const list = await http().get(url()).expect(200);
      expect(ids(list.body)).toEqual([1, 2, 3]);
    });

    it('reorders, lists and shows the product detail in that order', async () => {
      await addImage();
      await addImage();
      await addImage();
      const res = await http()
        .put(`${url()}/order`)
        .send({ imageIds: [3, 1, 2] })
        .expect(200);
      expect(ids(res.body)).toEqual([3, 1, 2]);
      expect(res.body.map((i: { position: number }) => i.position)).toEqual([
        0, 1, 2,
      ]);
      const list = await http().get(url()).expect(200);
      expect(ids(list.body)).toEqual([3, 1, 2]);
      const product = await http().get('/products/1').expect(200);
      expect(ids(product.body.images)).toEqual([3, 1, 2]);
    });

    it('appends after the last image once images were reordered or removed', async () => {
      await addImage();
      await addImage();
      await http()
        .put(`${url()}/order`)
        .send({ imageIds: [2, 1] })
        .expect(200);
      await http().delete(`${url()}/2`).expect(204);
      const added = await addImage();
      expect(added.body.position).toBe(2);
      const list = await http().get(url()).expect(200);
      expect(ids(list.body)).toEqual([1, 3]);
    });

    it('breaks ties by id', async () => {
      await addImage();
      await addImage();
      await prisma.image.updateMany({ data: { position: 0 } });
      const list = await http().get(url()).expect(200);
      expect(ids(list.body)).toEqual([1, 2]);
    });

    it('keeps the main flag when reordering', async () => {
      await addImage();
      await addImage({ isMain: true });
      await http()
        .put(`${url()}/order`)
        .send({ imageIds: [2, 1] })
        .expect(200);
      const list = await http().get(url()).expect(200);
      expect(list.body.map((i: { isMain: boolean }) => i.isMain)).toEqual([
        true,
        false,
      ]);
    });

    it('refuses a list that is not every image of the product once', async () => {
      await addImage();
      await addImage();
      for (const imageIds of [[1], [1, 1], [1, 2, 3], [1, 9], 'x']) {
        await http().put(`${url()}/order`).send({ imageIds }).expect(400);
      }
      await http().put(`${url()}/order`).send({}).expect(400);
      const list = await http().get(url()).expect(200);
      expect(ids(list.body)).toEqual([1, 2]);
    });

    it('refuses the images of another product and returns 404 for a missing product', async () => {
      await http().post('/products').send(productBody).expect(201);
      await addImage({}, 1, 201);
      await addImage({}, 2, 201);
      await http()
        .put(`${url(1)}/order`)
        .send({ imageIds: [2] })
        .expect(400);
      await http()
        .put(`${url(99)}/order`)
        .send({ imageIds: [] })
        .expect(404);
    });
  });

  describe('delete', () => {
    it('deletes the file in the storage and the row', async () => {
      const image = await addImage({}, 1, 201);
      await http().delete(`${url()}/${image.body.id}`).expect(204);
      expect(storage.files.has(image.body.path)).toBe(false);
      expect(await prisma.image.count()).toBe(0);
    });

    it('keeps the row when the storage fails, then succeeds on retry', async () => {
      const image = await addImage({}, 1, 201);
      storage.failing = true;
      await http().delete(`${url()}/${image.body.id}`).expect(502);
      expect(await prisma.image.count()).toBe(1);
      storage.failing = false;
      await http().delete(`${url()}/${image.body.id}`).expect(204);
      expect(await prisma.image.count()).toBe(0);
    });

    it('returns 404 for a missing image or one of another product', async () => {
      const image = await addImage({}, 1, 201);
      await http().delete(`${url()}/99`).expect(404);
      await http()
        .delete(`${url(99)}/${image.body.id}`)
        .expect(404);
      expect(storage.files.has(image.body.path)).toBe(true);
    });
  });

  describe('deleting a product', () => {
    it('deletes all its files in the storage, its images and its variants', async () => {
      const a = await addImage({}, 1, 201);
      const b = await addImage({}, 1, 201);
      await http().post('/products').send(productBody).expect(201);
      const other = await addImage({}, 2, 201);
      await http().delete('/products/1').expect(204);
      expect(storage.files.has(a.body.path)).toBe(false);
      expect(storage.files.has(b.body.path)).toBe(false);
      expect(storage.files.has(other.body.path)).toBe(true);
      expect(await prisma.image.count()).toBe(1);
    });

    it('keeps the product and its images when the storage fails', async () => {
      await addImage({}, 1, 201);
      storage.failing = true;
      await http().delete('/products/1').expect(502);
      expect(await prisma.product.count()).toBe(1);
      expect(await prisma.image.count()).toBe(1);
      storage.failing = false;
      await http().delete('/products/1').expect(204);
      expect(await prisma.product.count()).toBe(0);
    });

    it('works for a product with no images', async () => {
      await http().delete('/products/1').expect(204);
    });
  });
});
