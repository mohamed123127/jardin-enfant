import { Module } from '@nestjs/common';
import { SizesController } from './sizes.controller.js';
import { SizesService } from './sizes.service.js';

@Module({
  controllers: [SizesController],
  providers: [SizesService],
})
export class SizesModule {}
