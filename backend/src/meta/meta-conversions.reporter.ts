import { Injectable, Logger } from '@nestjs/common';
import { PurchaseReporter } from './purchase-reporter.js';
import { buildPurchasePayload, type PurchaseInput } from './purchase-event.js';

@Injectable()
export class MetaConversionsReporter extends PurchaseReporter {
  private readonly logger = new Logger(MetaConversionsReporter.name);

  async reportPurchase(input: PurchaseInput) {
    const { META_PIXEL_ID, META_CAPI_TOKEN, META_TEST_EVENT_CODE } = process.env;
    if (!META_PIXEL_ID || !META_CAPI_TOKEN) {
      this.logger.warn('Meta Conversions API is not configured: the Purchase event is skipped');
      return;
    }
    const response = await fetch(
      `https://graph.facebook.com/v23.0/${META_PIXEL_ID}/events`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...buildPurchasePayload(input, META_TEST_EVENT_CODE || undefined),
          access_token: META_CAPI_TOKEN,
        }),
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!response.ok) {
      throw new Error(`Meta answered ${response.status}: ${await response.text()}`);
    }
  }
}
