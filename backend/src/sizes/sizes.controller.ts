import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { Public } from '../auth/public.decorator.js';
import { idSchema } from '../common/schemas.js';
import {
  createSizeSchema,
  updateSizeSchema,
  type CreateSizeDto,
  type UpdateSizeDto,
} from './sizes.schema.js';
import { SizesService } from './sizes.service.js';

@Controller('sizes')
export class SizesController {
  constructor(private readonly sizes: SizesService) {}

  @Public()
  @Get()
  findAll() {
    return this.sizes.findAll();
  }

  @Public()
  @Get(':id')
  findOne(@Param('id', { schema: idSchema }) id: number) {
    return this.sizes.findOne(id);
  }

  @Post()
  create(@Body({ schema: createSizeSchema }) dto: CreateSizeDto) {
    return this.sizes.create(dto);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: updateSizeSchema }) dto: UpdateSizeDto,
  ) {
    return this.sizes.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', { schema: idSchema }) id: number) {
    return this.sizes.remove(id);
  }
}
