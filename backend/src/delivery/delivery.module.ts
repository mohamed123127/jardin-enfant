import { Module } from '@nestjs/common';
import { DeliveryCarrier } from './delivery-carrier.js';
import { DeliveryController } from './delivery.controller.js';
import { DeliveryService } from './delivery.service.js';
import { EcomCarrier } from './ecom.carrier.js';

@Module({
  controllers: [DeliveryController],
  providers: [DeliveryService, { provide: DeliveryCarrier, useClass: EcomCarrier }],
  exports: [DeliveryCarrier],
})
export class DeliveryModule {}
