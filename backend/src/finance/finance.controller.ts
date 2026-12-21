import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import type { DayRangeQuery } from '../common/dates.js';
import { idSchema } from '../common/schemas.js';
import {
  createTransactionSchema,
  salesQuerySchema,
  summaryQuerySchema,
  transactionListQuerySchema,
  updateTransactionSchema,
  type CreateTransactionDto,
  type SalesQuery,
  type TransactionListQuery,
  type UpdateTransactionDto,
} from './finance.schema.js';
import { FinanceService } from './finance.service.js';

@Controller('finance')
export class FinanceController {
  constructor(private readonly finance: FinanceService) {}

  @Get('summary')
  summary(@Query({ schema: summaryQuerySchema }) query: DayRangeQuery) {
    return this.finance.summary(query);
  }

  @Get('sales')
  sales(@Query({ schema: salesQuerySchema }) query: SalesQuery) {
    return this.finance.sales(query);
  }

  @Get('transactions')
  findAll(
    @Query({ schema: transactionListQuerySchema }) query: TransactionListQuery,
  ) {
    return this.finance.findAll(query);
  }

  @Post('transactions')
  create(
    @Body({ schema: createTransactionSchema }) dto: CreateTransactionDto,
  ) {
    return this.finance.create(dto);
  }

  @Patch('transactions/:id')
  update(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: updateTransactionSchema }) dto: UpdateTransactionDto,
  ) {
    return this.finance.update(id, dto);
  }

  @Delete('transactions/:id')
  @HttpCode(204)
  remove(@Param('id', { schema: idSchema }) id: number) {
    return this.finance.remove(id);
  }
}
