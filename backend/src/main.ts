import './common/load-env.js';
import { NestFactory } from '@nestjs/core';
import { AppModule, ObserveInstrument } from './app.module.js';
import { configureApp } from './common/configure-app.js';

async function bootstrap() {
  const internalKey = process.env.INTERNAL_API_KEY;
  if (!internalKey || internalKey.length < 32) {
    // Without it the store's calls count against the store server's own IP,
    // so the order limit would soon block every shopper at once.
    const message =
      'INTERNAL_API_KEY must be set (32+ characters) and shared with the store and dashboard';
    if (process.env.NODE_ENV === 'production') throw new Error(message);
    console.warn(`[security] ${message}`);
  }
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });
  configureApp(app);
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
