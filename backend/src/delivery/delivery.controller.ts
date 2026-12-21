import { Controller, Get, Param } from '@nestjs/common';
import { Public } from '../auth/public.decorator.js';
import { idSchema } from '../common/schemas.js';
import { DeliveryService } from './delivery.service.js';

/** What the checkout needs to pick a delivery: no account. */
@Controller('delivery')
export class DeliveryController {
  constructor(private readonly delivery: DeliveryService) {}

  @Public()
  @Get('wilayas')
  wilayas() {
    return this.delivery.wilayas();
  }

  @Public()
  @Get('wilayas/:id/communes')
  communes(@Param('id', { schema: idSchema }) id: number) {
    return this.delivery.communes(id);
  }

  @Public()
  @Get('wilayas/:id/stop-desks')
  stopDesks(@Param('id', { schema: idSchema }) id: number) {
    return this.delivery.stopDesks(id);
  }
}
