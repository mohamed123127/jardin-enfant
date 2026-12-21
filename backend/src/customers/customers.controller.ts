import { Controller, Get, Query } from '@nestjs/common';
import { z } from 'zod';
import { paginationQuerySchema } from '../common/pagination.js';
import { CustomersService } from './customers.service.js';

const customerListQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().min(1).max(100).optional(),
});

@Controller('customers')
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  @Get()
  findAll(
    @Query({ schema: customerListQuerySchema })
    query: z.infer<typeof customerListQuerySchema>,
  ) {
    return this.customers.findAll(query);
  }
}
