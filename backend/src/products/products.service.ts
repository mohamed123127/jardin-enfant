import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import type { ProductListQuery } from '../common/pagination.js';
import { toPage, toSkipTake } from '../common/pagination.js';
import { ImageStorage } from '../images/image-storage.js';
import { imageOrder } from '../images/images.service.js';
import { validationException } from '../common/configure-app.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { toVariantDto } from '../variants/variant.dto.js';
import { ageRange } from './age-range.js';
import { productBarcode } from './barcode.js';
import {
  OLD_PRICE_MESSAGE,
  oldPriceIsHigher,
  type CreateProductDto,
  type SizeMeasureDto,
  type UpdateProductDto,
} from './products.schema.js';

// lastVariantNumber is internal, so it is never selected.
const productFields = {
  id: true,
  barcode: true,
  name: true,
  description: true,
  purchasePrice: true,
  sellingPrice: true,
  oldPrice: true,
  gender: true,
  isVisible: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.ProductSelect;

const listSelect = {
  ...productFields,
  variants: {
    select: {
      stock: true,
      size: { select: { name: true, maxName: true, unitName: true } },
      color: { select: { id: true, hex: true, family: true } },
    },
  },
  images: {
    where: { isMain: true },
    select: { id: true, path: true, colorId: true },
  },
  categories: { select: { categoryId: true } },
} satisfies Prisma.ProductSelect;

const detailSelect = {
  ...productFields,
  variants: {
    orderBy: { id: 'asc' },
    include: { size: true, color: true },
  },
  images: {
    orderBy: imageOrder,
    select: { id: true, path: true, colorId: true, isMain: true },
  },
  categories: { select: { categoryId: true } },
  measures: {
    orderBy: { size: { order: 'asc' } },
    select: {
      sizeId: true,
      shirtLength: true,
      sleeveLength: true,
      pantsLength: true,
    },
  },
} satisfies Prisma.ProductSelect;

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: ImageStorage,
  ) {}

  async findAll(query: ProductListQuery) {
    const where: Prisma.ProductWhereInput =
      query.visible === undefined ? {} : { isVisible: query.visible };
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        ...toSkipTake(query),
        // Newest first. The id breaks ties so pages never overlap.
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: listSelect,
      }),
    ]);
    const data = rows.map(({ variants, images, categories, ...product }) => ({
      ...product,
      categoryIds: categories.map((c) => c.categoryId),
      ageRange: ageRange(variants.map((v) => v.size)),
      totalStock: variants.reduce((sum, v) => sum + v.stock, 0),
      colors: [...new Map(variants.map((v) => [v.color.id, v.color])).values()],
      // The colour and size pairs that can still be bought, for the shop filters.
      inStock: variants
        .filter((v) => v.stock > 0)
        .map((v) => ({
          colorId: v.color.id,
          size: v.size.name,
          maxSize: v.size.maxName,
          unit: v.size.unitName,
        })),
      mainImage: images[0] ?? null,
    }));
    return toPage(data, total, query);
  }

  async findOne(id: number, { visibleOnly = false } = {}) {
    const row = await this.prisma.product.findUnique({
      where: { id },
      select: detailSelect,
    });
    if (!row || (visibleOnly && !row.isVisible)) {
      throw new NotFoundException(`Product ${id} not found`);
    }
    const { variants, measures, categories, ...product } = row;
    return {
      ...product,
      categoryIds: categories.map((c) => c.categoryId),
      measurements: measures,
      ageRange: ageRange(variants.map((v) => v.size)),
      variants: variants.map(toVariantDto),
    };
  }

  async create({ measurements, categoryIds, ...dto }: CreateProductDto) {
    // Take the next id first: the barcode is computed from it.
    const [{ id }] = await this.prisma.$queryRaw<{ id: number }[]>`
      SELECT nextval(pg_get_serial_sequence('"products"', 'id'))::int AS id`;
    await this.prisma.$transaction(async (tx) => {
      await tx.product.create({
        data: {
          ...dto,
          description: dto.description ?? '',
          id,
          barcode: productBarcode(id),
        },
        select: { id: true },
      });
      await this.replaceMeasurements(tx, id, measurements);
      await this.replaceCategories(tx, id, categoryIds);
    });
    return this.findOne(id);
  }

  async update(id: number, { measurements, categoryIds, ...dto }: UpdateProductDto) {
    if (dto.oldPrice !== undefined || dto.sellingPrice !== undefined) {
      const current = await this.prisma.product.findUnique({
        where: { id },
        select: { sellingPrice: true, oldPrice: true },
      });
      if (!current) throw new NotFoundException(`Product ${id} not found`);
      if (!oldPriceIsHigher({ ...current, ...dto })) {
        throw new BadRequestException(OLD_PRICE_MESSAGE);
      }
    }
    await this.prisma.$transaction(async (tx) => {
      // An empty update still checks that the product exists.
      await tx.product.update({ where: { id }, data: dto });
      await this.replaceMeasurements(tx, id, measurements);
      await this.replaceCategories(tx, id, categoryIds);
    });
    return this.findOne(id);
  }

  /** Replaces the categories of the product. Undefined leaves them alone. */
  private async replaceCategories(
    tx: Prisma.TransactionClient,
    productId: number,
    categoryIds: number[] | undefined,
  ) {
    if (categoryIds === undefined) return;
    const ids = [...new Set(categoryIds)];
    const found = new Set(
      (await tx.category.findMany({ where: { id: { in: ids } }, select: { id: true } })).map(
        (c) => c.id,
      ),
    );
    const unknown = categoryIds.flatMap((id, i) =>
      found.has(id) ? [] : [{ message: `Category ${id} does not exist`, path: ['categoryIds', i] }],
    );
    if (unknown.length > 0) throw validationException(unknown);
    await tx.productCategory.deleteMany({ where: { productId } });
    await tx.productCategory.createMany({
      data: ids.map((categoryId) => ({ productId, categoryId })),
    });
  }

  /** Replaces the whole set. Undefined leaves it alone. Only sizes the product has a variant of. */
  private async replaceMeasurements(
    tx: Prisma.TransactionClient,
    productId: number,
    measurements: SizeMeasureDto[] | undefined,
  ) {
    if (measurements === undefined) return;
    const owned = new Set(
      (
        await tx.variant.findMany({
          where: { productId },
          select: { sizeId: true },
          distinct: ['sizeId'],
        })
      ).map((v) => v.sizeId),
    );
    const unknown = measurements.flatMap((m, i) =>
      owned.has(m.sizeId)
        ? []
        : [
            {
              message: `This product has no variant of size ${m.sizeId}`,
              path: ['measurements', i, 'sizeId'],
            },
          ],
    );
    if (unknown.length > 0) throw validationException(unknown);
    await tx.sizeMeasure.deleteMany({ where: { productId } });
    // A size with no value filled is the same as no entry.
    const filled = measurements.filter(
      (m) =>
        m.shirtLength != null ||
        m.sleeveLength != null ||
        m.pantsLength != null,
    );
    await tx.sizeMeasure.createMany({
      data: filled.map((m) => ({
        productId,
        sizeId: m.sizeId,
        shirtLength: m.shirtLength ?? null,
        sleeveLength: m.sleeveLength ?? null,
        pantsLength: m.pantsLength ?? null,
      })),
    });
  }

  /**
   * Image files go first, then the product (its variants and image rows follow
   * by database cascade). If the storage fails, nothing else is deleted and the
   * request can be retried: a file that is already gone counts as deleted.
   */
  async remove(id: number) {
    const images = await this.prisma.image.findMany({
      where: { productId: id },
      select: { path: true },
    });
    for (const { path } of images) await this.storage.delete(path);
    await this.prisma.product.delete({ where: { id } });
  }
}
