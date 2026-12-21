import type { PurchaseInput } from './purchase-event.js';

/** Reports a sale to Meta. The Conversions API in production, a fake in tests. */
export abstract class PurchaseReporter {
  abstract reportPurchase(input: PurchaseInput): Promise<void>;
}
