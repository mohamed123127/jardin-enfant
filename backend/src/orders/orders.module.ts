import { Module } from '@nestjs/common';
import { DeliveryModule } from '../delivery/delivery.module.js';
import { EmailModule } from '../email/email.module.js';
import { MetaModule } from '../meta/meta.module.js';
import { OrderShipmentService } from './order-shipment.service.js';
import { OrderTrackingService } from './order-tracking.service.js';
import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';

@Module({
  imports: [DeliveryModule, EmailModule, MetaModule],
  controllers: [OrdersController],
  providers: [OrdersService, OrderShipmentService, OrderTrackingService],
})
export class OrdersModule {}
