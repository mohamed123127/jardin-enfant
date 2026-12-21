import { Module } from '@nestjs/common';
import { MetaConversionsReporter } from './meta-conversions.reporter.js';
import { PurchaseReporter } from './purchase-reporter.js';

@Module({
  providers: [{ provide: PurchaseReporter, useClass: MetaConversionsReporter }],
  exports: [PurchaseReporter],
})
export class MetaModule {}
