import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../auth/public.decorator.js';
import { LIMITS } from '../security/security.module.js';
import { idSchema } from '../common/schemas.js';
import {
  createOrderSchema,
  orderListQuerySchema,
  publicIdSchema,
  quoteSchema,
  updateOrderSchema,
  updateOrderStatusSchema,
  type CreateOrderDto,
  type OrderListQuery,
  type QuoteDto,
  type UpdateOrderDto,
  type UpdateOrderStatusDto,
} from './orders.schema.js';
import { OrdersService } from './orders.service.js';

@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  findAll(@Query({ schema: orderListQuerySchema }) query: OrderListQuery) {
    return this.orders.findAll(query);
  }

  // The customer's confirmation page: the unguessable publicId is the only key.
  @Public()
  @Throttle(LIMITS.trackOrder)
  @Get('track/:publicId')
  track(@Param('publicId', { schema: publicIdSchema }) publicId: string) {
    return this.orders.track(publicId);
  }

  // The cart's prices with the offer discounts, before the order exists.
  @Public()
  @Throttle(LIMITS.stockCheck)
  @Post('quote')
  quote(@Body({ schema: quoteSchema }) dto: QuoteDto) {
    return this.orders.quote(dto.items);
  }

  @Get(':id')
  findOne(@Param('id', { schema: idSchema }) id: number) {
    return this.orders.findOne(id);
  }

  // Customers order without an account. The purchase cost stays private.
  @Public()
  @Throttle(LIMITS.createOrder)
  @Post()
  async create(@Body({ schema: createOrderSchema }) dto: CreateOrderDto) {
    const { items, ...order } = await this.orders.create(dto);
    return { ...order, items: items.map(({ unitCost: _unitCost, ...item }) => item) };
  }

  @Patch(':id')
  update(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: updateOrderSchema }) dto: UpdateOrderDto,
  ) {
    return this.orders.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', { schema: idSchema }) id: number) {
    await this.orders.remove(id);
  }

  @Post(':id/shipment')
  retryShipment(@Param('id', { schema: idSchema }) id: number) {
    return this.orders.retryShipment(id);
  }

  @Patch(':id/status')
  setStatus(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: updateOrderStatusSchema }) dto: UpdateOrderStatusDto,
  ) {
    return this.orders.setStatus(id, dto);
  }
}
