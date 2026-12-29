import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module.js';
import { AuthGuard } from '../src/auth/auth.guard.js';
import type { AuthedRequest } from '../src/auth/current-admin.decorator.js';
import { configureApp } from '../src/common/configure-app.js';
import { DeliveryCarrier } from '../src/delivery/delivery-carrier.js';
import { CustomerMailer } from '../src/email/customer-mailer.js';
import { AdminMailer } from '../src/email/admin-mailer.js';
import { ImageStorage } from '../src/images/image-storage.js';
import { PurchaseReporter } from '../src/meta/purchase-reporter.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { FakeDeliveryCarrier } from './fake-delivery-carrier.js';
import { FakeImageStorage } from './fake-image-storage.js';
import { FakeAdminMailer, FakeCustomerMailer, FakePurchaseReporter } from './fake-notifications.js';

export const TEST_ADMIN = { id: 1, name: 'Test Admin', email: 'test@example.com' };

/**
 * By default every request is an admin, so the tests of one module do not
 * repeat the sign-in. Pass { realAuth: true } to run the real guard.
 */
export async function createTestApp({ realAuth = false } = {}) {
  const storage = new FakeImageStorage();
  const carrier = new FakeDeliveryCarrier();
  const mailer = new FakeAdminMailer();
  const customerMailer = new FakeCustomerMailer();
  const reporter = new FakePurchaseReporter();
  const builder = Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(ImageStorage)
    .useValue(storage)
    .overrideProvider(DeliveryCarrier)
    .useValue(carrier)
    .overrideProvider(AdminMailer)
    .useValue(mailer)
    .overrideProvider(CustomerMailer)
    .useValue(customerMailer)
    .overrideProvider(PurchaseReporter)
    .useValue(reporter);
  if (!realAuth) {
    builder.overrideProvider(AuthGuard).useValue({
      canActivate(context: import('@nestjs/common').ExecutionContext) {
        const request = context.switchToHttp().getRequest<AuthedRequest>();
        // A test can ask to be anonymous with this header.
        if (request.headers['x-test-anonymous'] === '1') {
          const isPublic = Reflect.getMetadata('isPublic', context.getHandler());
          return Boolean(isPublic);
        }
        request.admin = TEST_ADMIN;
        return true;
      },
    });
  }
  const moduleRef = await builder.compile();
  const app: INestApplication = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();
  return { app, prisma: app.get(PrismaService), storage, carrier, mailer, customerMailer, reporter };
}

/** Empties every table and restarts the ids, so each test starts clean. */
export async function resetDatabase(prisma: PrismaService) {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "notify_events", "notify_subscribers", "coupons", "order_items", "orders", "transactions", "admins", "images", "variants", "products", "sizes", "colors", "categories", "groups" RESTART IDENTITY CASCADE',
  );
  // The settings row stays (the migration made it). Coupon earning goes back to off.
  await prisma.setting.update({ where: { id: 1 }, data: { couponsEarning: false } });
}

/** Turns on the coupon earning switch, which every reset puts back off. */
export const enableCouponEarning = (prisma: PrismaService) =>
  prisma.setting.update({ where: { id: 1 }, data: { couponsEarning: true } });

/** One visible product with one variant in stock. Returns the ids. */
export async function seedVariant(
  prisma: PrismaService,
  {
    stock = 5,
    sellingPrice = 2000,
    purchasePrice = 1200,
    isVisible = true,
    name = 'Ensemble',
  } = {},
) {
  const product = await prisma.product.create({
    data: {
      id: (await prisma.product.count()) + 1,
      barcode: 100_000_000 + (await prisma.product.count()) + 1,
      name,
      description: 'D',
      purchasePrice,
      sellingPrice,
      gender: 'girl',
      isVisible,
      lastVariantNumber: 1,
    },
  });
  const size = await prisma.size.upsert({
    where: { name_maxName_unitName: { name: 3, maxName: 3, unitName: 'years' } },
    create: { name: 3, maxName: 3, unitName: 'years', order: 3 },
    update: {},
  });
  const color = await prisma.color.create({
    data: { nameAr: 'أحمر' + product.id, nameFr: 'Rouge' + product.id, hex: '#FF000' + (product.id % 10) },
  });
  const variant = await prisma.variant.create({
    data: {
      productId: product.id,
      sizeId: size.id,
      colorId: color.id,
      barcode: BigInt(product.barcode) * 1000n + 1n,
      stock,
    },
  });
  return { productId: product.id, variantId: variant.id };
}

/** A new order body. Each call gets its own requestId, like each checkout attempt. */
export const validOrder = (variantId: number, quantity = 1) => ({
  requestId: randomUUID(),
  customerName: 'Amina Benali',
  phone: '0550 12 34 56',
  wilayaId: 16,
  commune: 'Bab Ezzouar',
  address: '12 rue des Oliviers',
  deliveryType: 'home' as const,
  items: [{ variantId, quantity }],
});
