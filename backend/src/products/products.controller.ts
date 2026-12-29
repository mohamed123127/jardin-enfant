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
import { CurrentAdmin, type SessionAdmin } from '../auth/current-admin.decorator.js';
import { Public } from '../auth/public.decorator.js';
import {
  productListQuerySchema,
  type ProductListQuery,
} from '../common/pagination.js';
import { idSchema } from '../common/schemas.js';
import {
  createProductSchema,
  moveProductSchema,
  updateProductSchema,
  type CreateProductDto,
  type MoveProductDto,
  type UpdateProductDto,
} from './products.schema.js';
import { ProductsService } from './products.service.js';

/** The purchase price is the shop's cost: visitors never see it. */
function withoutCost<T extends { purchasePrice: unknown }>({
  purchasePrice: _purchasePrice,
  ...product
}: T): Omit<T, 'purchasePrice'> {
  return product;
}

@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  // The store reads products without an account, and sees visible ones only.
  @Public()
  @Get()
  async findAll(
    @Query({ schema: productListQuerySchema }) query: ProductListQuery,
    @CurrentAdmin() admin?: SessionAdmin,
  ) {
    if (admin) return this.products.findAll(query);
    const page = await this.products.findAll({ ...query, visible: true });
    return { ...page, data: page.data.map(withoutCost) };
  }

  @Public()
  @Get(':id')
  async findOne(
    @Param('id', { schema: idSchema }) id: number,
    @CurrentAdmin() admin?: SessionAdmin,
  ) {
    const product = await this.products.findOne(id, { visibleOnly: !admin });
    return admin ? product : withoutCost(product);
  }

  @Post()
  create(@Body({ schema: createProductSchema }) dto: CreateProductDto) {
    return this.products.create(dto);
  }

  @Patch(':id/position')
  move(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: moveProductSchema }) dto: MoveProductDto,
  ) {
    return this.products.move(id, dto.position);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: updateProductSchema }) dto: UpdateProductDto,
  ) {
    return this.products.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', { schema: idSchema }) id: number) {
    return this.products.remove(id);
  }
}
