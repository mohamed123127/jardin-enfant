import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { LIMITS } from '../security/security.module.js';
import { Public } from '../auth/public.decorator.js';
import { checkStockSchema, type CheckStockDto } from './stock.schema.js';
import { StockService } from './stock.service.js';

@Controller('stock')
export class StockController {
  constructor(private readonly stock: StockService) {}

  @Public()
  @Throttle(LIMITS.stockCheck)
  @Post('check')
  @HttpCode(200)
  check(@Body({ schema: checkStockSchema }) dto: CheckStockDto) {
    return this.stock.check(dto);
  }
}
