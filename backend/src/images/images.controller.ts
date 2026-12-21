import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { idSchema } from '../common/schemas.js';
import {
  createImageSchema,
  reorderImagesSchema,
  updateImageSchema,
  type CreateImageDto,
  type ReorderImagesDto,
  type UpdateImageDto,
} from './images.schema.js';
import { ImagesService } from './images.service.js';

@Controller('products/:productId/images')
export class ImagesController {
  constructor(private readonly images: ImagesService) {}

  @Post('upload-link')
  @HttpCode(200)
  createUploadLink(
    @Param('productId', { schema: idSchema }) productId: number,
  ) {
    return this.images.createUploadLink(productId);
  }

  @Get()
  findAll(@Param('productId', { schema: idSchema }) productId: number) {
    return this.images.findAll(productId);
  }

  @Post()
  create(
    @Param('productId', { schema: idSchema }) productId: number,
    @Body({ schema: createImageSchema }) dto: CreateImageDto,
  ) {
    return this.images.create(productId, dto);
  }

  @Put('order')
  reorder(
    @Param('productId', { schema: idSchema }) productId: number,
    @Body({ schema: reorderImagesSchema }) dto: ReorderImagesDto,
  ) {
    return this.images.reorder(productId, dto);
  }

  @Patch(':imageId')
  update(
    @Param('productId', { schema: idSchema }) productId: number,
    @Param('imageId', { schema: idSchema }) imageId: number,
    @Body({ schema: updateImageSchema }) dto: UpdateImageDto,
  ) {
    return this.images.update(productId, imageId, dto);
  }

  @Delete(':imageId')
  @HttpCode(204)
  remove(
    @Param('productId', { schema: idSchema }) productId: number,
    @Param('imageId', { schema: idSchema }) imageId: number,
  ) {
    return this.images.remove(productId, imageId);
  }
}
