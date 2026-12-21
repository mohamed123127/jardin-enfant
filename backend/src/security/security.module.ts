import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { AppThrottlerGuard } from './app-throttler.guard.js';
import { HealthController } from './health.controller.js';

/**
 * Per-route limits. Each route counts on its own, per visitor IP.
 * Routes with tighter needs set them with @Throttle (see LIMITS).
 * Imported first in AppModule so this guard runs before the auth guard.
 */
@Module({
  imports: [
    ThrottlerModule.forRoot({
      throttlers: [{ name: 'default', ttl: 60_000, limit: 120 }],
    }),
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: AppThrottlerGuard }],
})
export class SecurityModule {}

const MINUTE = 60_000;

/** Tighter limits for the routes bots go after. Many Algerian mobile users share one IP (CGNAT), so these stay generous. */
export const LIMITS = {
  /** Password guessing. */
  login: { default: { limit: 10, ttl: 15 * MINUTE } },
  /** Fake orders. A per-phone daily cap backs this up in OrdersService. */
  createOrder: { default: { limit: 20, ttl: 60 * MINUTE } },
  /** The cart checks stock on each change. */
  stockCheck: { default: { limit: 60, ttl: MINUTE } },
  /** Guessing order ids. */
  trackOrder: { default: { limit: 30, ttl: MINUTE } },
  /** Guessing coupon codes. */
  /** Bots filling the email list. */
  subscribe: { default: { limit: 10, ttl: 60 * MINUTE } },
  checkCoupon: { default: { limit: 20, ttl: 10 * MINUTE } },
};
