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
  createColorSchema,
  updateColorSchema,
  type CreateColorDto,
  type UpdateColorDto,
} from './colors.schema.js';
import { ColorsService } from './colors.service.js';

@Controller('colors')
export class ColorsController {
  constructor(private readonly colors: ColorsService) {}

  @Public()
  @Get()
  findAll() {
    return this.colors.findAll();
  }

  @Public()
  @Get(':id')
  findOne(@Param('id', { schema: idSchema }) id: number) {
    return this.colors.findOne(id);
  }

  @Post()
  create(@Body({ schema: createColorSchema }) dto: CreateColorDto) {
    return this.colors.create(dto);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: updateColorSchema }) dto: UpdateColorDto,
  ) {
    return this.colors.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', { schema: idSchema }) id: number) {
    return this.colors.remove(id);
  }
}
