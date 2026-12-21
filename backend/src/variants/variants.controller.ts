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
import { idSchema } from '../common/schemas.js';
import {
  createVariantSchema,
  updateVariantSchema,
  type CreateVariantDto,
  type UpdateVariantDto,
} from './variants.schema.js';
import { VariantsService } from './variants.service.js';

@Controller('products/:productId/variants')
export class VariantsController {
  constructor(private readonly variants: VariantsService) {}

  @Get()
  findAll(@Param('productId', { schema: idSchema }) productId: number) {
    return this.variants.findAll(productId);
  }

  @Post()
  create(
    @Param('productId', { schema: idSchema }) productId: number,
    @Body({ schema: createVariantSchema }) dto: CreateVariantDto,
  ) {
    return this.variants.create(productId, dto);
  }

  @Patch(':variantId')
  update(
    @Param('productId', { schema: idSchema }) productId: number,
    @Param('variantId', { schema: idSchema }) variantId: number,
    @Body({ schema: updateVariantSchema }) dto: UpdateVariantDto,
  ) {
    return this.variants.update(productId, variantId, dto);
  }

  @Delete(':variantId')
  @HttpCode(204)
  remove(
    @Param('productId', { schema: idSchema }) productId: number,
    @Param('variantId', { schema: idSchema }) variantId: number,
  ) {
    return this.variants.remove(productId, variantId);
  }
}
