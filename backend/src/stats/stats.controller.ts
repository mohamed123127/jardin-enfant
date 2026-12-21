import { Controller, Get, Query } from '@nestjs/common';
import { dayRangeQuerySchema, type DayRangeQuery } from '../common/dates.js';
import { StatsService } from './stats.service.js';

@Controller('stats')
export class StatsController {
  constructor(private readonly stats: StatsService) {}

  @Get('overview')
  overview(@Query({ schema: dayRangeQuerySchema }) query: DayRangeQuery) {
    return this.stats.overview(query);
  }
}
