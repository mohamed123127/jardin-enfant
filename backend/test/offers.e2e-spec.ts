import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import type { FakeDeliveryCarrier } from './fake-delivery-carrier.js';
import { createTestApp, resetDatabase, seedVariant, validOrder } from './helpers.js';

describe('Offers (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let carrier: FakeDeliveryCarrier;
  let phone = 0;
  const http = () => request(app.getHttpServer());
  const anonymous = () => ({
    get: (url: string) => http().get(url).set('x-test-anonymous', '1'),
    post: (url: string) => http().post(url).set('x-test-anonymous', '1'),
  });

  beforeAll(async () => {
    ({ app, prisma, carrier } = await createTestApp());
    await prisma.wilaya.update({ where: { id: 16 }, data: { homeFee: 600, deskFee: 400 } });
  });
  afterAll(async () => {
    await prisma.wilaya.update({ where: { id: 16 }, data: { homeFee: 0, deskFee: 0 } });
    await app.close();
  });
  beforeEach(async () => {
    carrier.reset();
    await resetDatabase(prisma);
  });

  const offer = (linkedProductId: number, extra: object = {}) => ({
    linkedProductId,
    textFr: 'Complète sa tenue',
    textAr: 'أكمل إطلالته',
    ...extra,
  });
  /** A carrier at 5000 DA and a linked product at the given price, with the offer between them. */
  async function seed(linkedPrice = 3000, discount: object = { discountType: 'percent', discountValue: 10 }) {
    const carrierProduct = await seedVariant(prisma, { sellingPrice: 5000, name: 'Carrier' });
    const linked = await seedVariant(prisma, { sellingPrice: linkedPrice, name: 'Linked' });
    await http()
      .patch(`/products/${carrierProduct.productId}`)
      .send({ offers: [offer(linked.productId, discount)] })
      .expect(200);
    return { carrierProduct, linked };
  }
  const order = async (items: { variantId: number; quantity: number }[], extra: object = {}) => {
    const created = await anonymous()
      .post('/orders')
      .send({ ...validOrder(items[0].variantId), phone: `0550${String(++phone).padStart(6, '0')}`, items, ...extra })
      .expect(201);
    return (await http().get(`/orders/${created.body.id}`).expect(200)).body;
  };

  it('saves offers in order and shows them with the linked product', async () => {
    const { carrierProduct, linked } = await seed();
    const detail = (await http().get(`/products/${carrierProduct.productId}`).expect(200)).body;
    expect(detail.offers).toEqual([
      {
        id: expect.any(Number),
        linkedProductId: linked.productId,
        textFr: 'Complète sa tenue',
        textAr: 'أكمل إطلالته',
        discountType: 'percent',
        discountValue: 10,
        linked: { id: linked.productId, name: 'Linked', sellingPrice: 3000, oldPrice: null, imagePath: null },
      },
    ]);
    // Left out: untouched. An empty list clears them.
    await http().patch(`/products/${carrierProduct.productId}`).send({ name: 'Carrier 2' }).expect(200);
    expect((await http().get(`/products/${carrierProduct.productId}`).expect(200)).body.offers).toHaveLength(1);
    await http().patch(`/products/${carrierProduct.productId}`).send({ offers: [] }).expect(200);
    expect((await http().get(`/products/${carrierProduct.productId}`).expect(200)).body.offers).toEqual([]);
  });

  it('refuses an offer on itself, on an unknown product, or with a bad discount', async () => {
    const { carrierProduct, linked } = await seed();
    const patch = (offers: object[]) =>
      http().patch(`/products/${carrierProduct.productId}`).send({ offers });
    await patch([offer(carrierProduct.productId)]).expect(400);
    await patch([offer(999)]).expect(400);
    await patch([offer(linked.productId, { discountType: 'percent', discountValue: 100 })]).expect(400);
    await patch([offer(linked.productId, { discountType: 'percent' })]).expect(400);
    await patch([offer(linked.productId, { discountValue: 10 })]).expect(400);
    await patch([offer(linked.productId, { discountType: null, discountValue: null })]).expect(200);
  });

  it('hides from visitors an offer on a hidden or sold-out product', async () => {
    const { carrierProduct, linked } = await seed();
    const visitor = () => anonymous().get(`/products/${carrierProduct.productId}`);
    expect((await visitor().expect(200)).body.offers).toHaveLength(1);
    await prisma.variant.update({ where: { id: linked.variantId }, data: { stock: 0 } });
    expect((await visitor().expect(200)).body.offers).toEqual([]);
    expect((await http().get(`/products/${carrierProduct.productId}`).expect(200)).body.offers).toHaveLength(1);
    await prisma.variant.update({ where: { id: linked.variantId }, data: { stock: 5 } });
    await prisma.product.update({ where: { id: linked.productId }, data: { isVisible: false } });
    expect((await visitor().expect(200)).body.offers).toEqual([]);
  });

  it('discounts the linked product in the order, in the quote and nowhere else', async () => {
    const { carrierProduct, linked } = await seed();
    const items = [
      { variantId: carrierProduct.variantId, quantity: 1 },
      { variantId: linked.variantId, quantity: 1 },
    ];
    const quote = (await anonymous().post('/orders/quote').send({ items }).expect(201)).body;
    expect(quote.subtotal).toBe(7700);
    expect(quote.savings).toBe(300);

    const placed = await order(items);
    expect(placed.subtotal).toBe(7700);
    expect(placed.discount).toBe(0);
    expect(placed.deliveryFee).toBe(600);
    expect(placed.total).toBe(8300);
    // The full price stays in oldPrice, like a promo piece: it earns no coupon.
    const row = await prisma.orderItem.findFirstOrThrow({ where: { orderId: placed.id, productId: linked.productId } });
    expect(row).toMatchObject({ unitPrice: 2700, oldPrice: 3000, quantity: 1 });
  });

  it('gives no discount without the carrier, or on a promo product', async () => {
    const { carrierProduct, linked } = await seed();
    const alone = await order([{ variantId: linked.variantId, quantity: 1 }]);
    expect(alone.subtotal).toBe(3000);

    await prisma.product.update({ where: { id: linked.productId }, data: { sellingPrice: 2500, oldPrice: 3000 } });
    const promo = await order([
      { variantId: carrierProduct.variantId, quantity: 1 },
      { variantId: linked.variantId, quantity: 1 },
    ]);
    expect(promo.subtotal).toBe(7500);
  });

  it('pairs pieces one for one', async () => {
    const { carrierProduct, linked } = await seed(3000, { discountType: 'amount', discountValue: 500 });
    const placed = await order([
      { variantId: carrierProduct.variantId, quantity: 1 },
      { variantId: linked.variantId, quantity: 2 },
    ]);
    expect(placed.subtotal).toBe(5000 + 2500 + 3000);
    expect(placed.items.filter((i: { productId: number }) => i.productId === linked.productId)).toHaveLength(2);
    // Stock was taken once per piece.
    expect((await prisma.variant.findUniqueOrThrow({ where: { id: linked.variantId } })).stock).toBe(3);
  });

  it('counts the discounted subtotal for free delivery, before the coupon', async () => {
    // 5000 + 5500 - 10% = 9950: not free. With 5000 + 5500 - 500 DA = 10000: free.
    const a = await seed(5500, { discountType: 'percent', discountValue: 10 });
    const items = [
      { variantId: a.carrierProduct.variantId, quantity: 1 },
      { variantId: a.linked.variantId, quantity: 1 },
    ];
    const notFree = await order(items);
    expect(notFree.subtotal).toBe(9950);
    expect(notFree.deliveryFee).toBe(600);

    await prisma.productOffer.updateMany({ data: { discountType: 'amount', discountValue: 500 } });
    const free = await order(items);
    expect(free.subtotal).toBe(10000);
    expect(free.deliveryFee).toBe(0);
  });

  it('keeps the quote public and validates it', async () => {
    await anonymous().post('/orders/quote').send({ items: [] }).expect(400);
    const res = await anonymous().post('/orders/quote').send({ items: [{ variantId: 999, quantity: 1 }] }).expect(201);
    expect(res.body).toEqual({ lines: [], subtotal: 0, savings: 0 });
  });
});
