import type { OrderEmailParams } from './order-email.js';

/** Tells the owner about a new order. EmailJS in production, a fake in tests. */
export abstract class AdminMailer {
  abstract sendNewOrder(params: OrderEmailParams): Promise<void>;
}
