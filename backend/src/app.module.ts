import { Module } from '@nestjs/common';
import { createObserveModule } from '@nestjs/observe';
import { CategoriesModule } from './categories/categories.module.js';
import { GroupsModule } from './groups/groups.module.js';
import { ColorsModule } from './colors/colors.module.js';
import { CouponsModule } from './coupons/coupons.module.js';
import { ProductsModule } from './products/products.module.js';
import { SizesModule } from './sizes/sizes.module.js';
import { ImagesModule } from './images/images.module.js';
import { VariantsModule } from './variants/variants.module.js';
import { StockModule } from './stock/stock.module.js';
import { AuthModule } from './auth/auth.module.js';
import { AdminsModule } from './admins/admins.module.js';
import { CustomersModule } from './customers/customers.module.js';
import { FinanceModule } from './finance/finance.module.js';
import { DeliveryModule } from './delivery/delivery.module.js';
import { OrdersModule } from './orders/orders.module.js';
import { StatsModule } from './stats/stats.module.js';
import { WilayasModule } from './wilayas/wilayas.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { SettingsModule } from './settings/settings.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { SecurityModule } from './security/security.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    // Distributed tracing, auto-correlated logs, request/job metrics, error
    // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com,
    // then run `npx @nestjs/observe link` to write your key pair into .env.
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'backend',
    }),
    SecurityModule,
    PrismaModule,
    AuthModule,
    CategoriesModule,
    GroupsModule,
    ColorsModule,
    SizesModule,
    ProductsModule,
    VariantsModule,
    ImagesModule,
    StockModule,
    AdminsModule,
    WilayasModule,
    DeliveryModule,
    OrdersModule,
    CouponsModule,
    CustomersModule,
    FinanceModule,
    StatsModule,
    SettingsModule,
    NotificationsModule,
  ],
})
export class AppModule {}
