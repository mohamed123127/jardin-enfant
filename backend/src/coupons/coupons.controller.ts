import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../auth/public.decorator.js';
import { idSchema } from '../common/schemas.js';
import { LIMITS } from '../security/security.module.js';
import {
  checkCouponSchema,
  couponListQuerySchema,
  createCouponSchema,
  updateCouponSchema,
  type CheckCouponDto,
  type CouponListQuery,
  type CreateCouponDto,
  type UpdateCouponDto,
} from './coupons.schema.js';
import { CouponsService } from './coupons.service.js';

@Controller('coupons')
export class CouponsController {
  constructor(private readonly coupons: CouponsService) {}

  @Public()
  @Throttle(LIMITS.checkCoupon)
  @Post('check')
  @HttpCode(200)
  check(@Body({ schema: checkCouponSchema }) dto: CheckCouponDto) {
    return this.coupons.check(dto.code);
  }

  @Get()
  findAll(@Query({ schema: couponListQuerySchema }) query: CouponListQuery) {
    return this.coupons.findAll(query);
  }

  @Get('stats')
  stats() {
    return this.coupons.stats();
  }

  @Post()
  create(@Body({ schema: createCouponSchema }) dto: CreateCouponDto) {
    return this.coupons.create(dto);
  }

  @Patch(':id')
  setEnabled(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: updateCouponSchema }) dto: UpdateCouponDto,
  ) {
    return this.coupons.setEnabled(id, dto.enabled);
  }
}
