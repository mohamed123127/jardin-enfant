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
  type OfferDto,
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
  position: true,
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
  groups: { select: { groupId: true } },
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
  groups: { select: { groupId: true } },
  offers: {
    orderBy: { position: 'asc' },
    select: {
      id: true,
      linkedProductId: true,
      textFr: true,
      textAr: true,
      discountType: true,
      discountValue: true,
      linked: {
        select: {
          id: true,
          name: true,
          sellingPrice: true,
          oldPrice: true,
          isVisible: true,
          images: { where: { isMain: true }, select: { path: true }, take: 1 },
          variants: { select: { stock: true } },
        },
      },
    },
  },
  measures: {
    orderBy: { size: { order: 'asc' } },
    select: {
      sizeId: true,
      shirtLength: true,
      sleeveLength: true,
      pantsLength: true,
      chestWidth: true,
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
    const and: Prisma.ProductWhereInput[] = [];
    if (query.visible !== undefined) and.push({ isVisible: query.visible });
    if (query.q) {
      const barcode = /^\d{1,9}$/.test(query.q) ? Number(query.q) : null;
      and.push({
        OR: [
          { name: { contains: query.q, mode: 'insensitive' } },
          ...(barcode === null ? [] : [{ barcode }]),
        ],
      });
    }
    if (query.categoryId) {
      and.push({ categories: { some: { categoryId: query.categoryId } } });
    }
    if (query.gender) and.push({ gender: query.gender });
    if (query.stock === 'in') and.push({ variants: { some: { stock: { gt: 0 } } } });
    if (query.stock === 'out') and.push({ variants: { none: { stock: { gt: 0 } } } });
    if (query.promo === true) and.push({ oldPrice: { not: null } });
    if (query.promo === false) and.push({ oldPrice: null });
    const where: Prisma.ProductWhereInput = and.length ? { AND: and } : {};
    const orderBy = ({
      position: [{ position: 'asc' }],
      newest: [{ createdAt: 'desc' }],
      oldest: [{ createdAt: 'asc' }],
      price_asc: [{ sellingPrice: 'asc' }],
      price_desc: [{ sellingPrice: 'desc' }],
      name_asc: [{ name: 'asc' }],
      name_desc: [{ name: 'desc' }],
    } satisfies Record<string, Prisma.ProductOrderByWithRelationInput[]>)[query.sort];
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        ...toSkipTake(query),
        // The id breaks ties so pages never overlap.
        orderBy: [...orderBy, { id: query.sort === 'oldest' ? 'asc' : 'desc' }],
        select: listSelect,
      }),
    ]);
    // The place in the whole store (1 = first), whatever the filters and the page.
    const rank = new Map((await this.orderedIds(this.prisma)).map((pid, i) => [pid, i + 1]));
    const data = rows.map(({ variants, images, categories, groups, ...product }) => ({
      ...product,
      position: rank.get(product.id) ?? product.position,
      categoryIds: categories.map((c) => c.categoryId),
      groupIds: groups.map((g) => g.groupId),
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
    const { variants, measures, categories, groups, offers, ...product } = row;
    return {
      ...product,
      offers: offers.flatMap(({ linked, ...offer }) => {
        const inStock = linked.variants.some((v) => v.stock > 0);
        // Visitors only see offers they can act on.
        if (visibleOnly && (!linked.isVisible || !inStock)) return [];
        return [
          {
            ...offer,
            linked: {
              id: linked.id,
              name: linked.name,
              sellingPrice: linked.sellingPrice,
              oldPrice: linked.oldPrice,
              imagePath: linked.images[0]?.path ?? null,
            },
          },
        ];
      }),
      categoryIds: categories.map((c) => c.categoryId),
      groupIds: groups.map((g) => g.groupId),
      measurements: measures,
      ageRange: ageRange(variants.map((v) => v.size)),
      variants: variants.map(toVariantDto),
    };
  }

  async create({ measurements, categoryIds, groupIds, offers, ...dto }: CreateProductDto) {
    // Take the next id first: the barcode is computed from it.
    const [{ id }] = await this.prisma.$queryRaw<{ id: number }[]>`
      SELECT nextval(pg_get_serial_sequence('"products"', 'id'))::int AS id`;
    await this.prisma.$transaction(async (tx) => {
      // A new product goes first: one place before the current first one.
      const first = await tx.product.aggregate({ _min: { position: true } });
      await tx.product.create({
        data: {
          ...dto,
          position: (first._min.position ?? 1) - 1,
          description: dto.description ?? '',
          id,
          barcode: productBarcode(id),
        },
        select: { id: true },
      });
      await this.replaceMeasurements(tx, id, measurements);
      await this.replaceCategories(tx, id, categoryIds);
      await this.replaceGroups(tx, id, groupIds);
      await this.replaceOffers(tx, id, offers);
    });
    return this.findOne(id);
  }

  async update(id: number, { measurements, categoryIds, groupIds, offers, ...dto }: UpdateProductDto) {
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
      await this.replaceGroups(tx, id, groupIds);
      await this.replaceOffers(tx, id, offers);
    });
    return this.findOne(id);
  }

  /** Replaces the offers of the product, in the given order. Undefined leaves them alone. */
  private async replaceOffers(
    tx: Prisma.TransactionClient,
    productId: number,
    offers: OfferDto[] | undefined,
  ) {
    if (offers === undefined) return;
    const found = new Set(
      (
        await tx.product.findMany({
          where: { id: { in: offers.map((o) => o.linkedProductId) } },
          select: { id: true },
        })
      ).map((p) => p.id),
    );
    const problems = offers.flatMap((o, i) => {
      if (o.linkedProductId === productId) {
        return [{ message: 'A product cannot have an offer on itself', path: ['offers', i, 'linkedProductId'] }];
      }
      return found.has(o.linkedProductId)
        ? []
        : [{ message: `Product ${o.linkedProductId} does not exist`, path: ['offers', i, 'linkedProductId'] }];
    });
    if (problems.length > 0) throw validationException(problems);
    await tx.productOffer.deleteMany({ where: { productId } });
    await tx.productOffer.createMany({
      data: offers.map((o, position) => ({
        productId,
        linkedProductId: o.linkedProductId,
        textFr: o.textFr,
        textAr: o.textAr,
        discountType: o.discountType ?? null,
        discountValue: o.discountType == null ? null : (o.discountValue ?? null),
        position,
      })),
    });
  }

  /** Replaces the groups of the product. Undefined leaves them alone. */
  private async replaceGroups(
    tx: Prisma.TransactionClient,
    productId: number,
    groupIds: number[] | undefined,
  ) {
    if (groupIds === undefined) return;
    const ids = [...new Set(groupIds)];
    const found = new Set(
      (await tx.group.findMany({ where: { id: { in: ids } }, select: { id: true } })).map((g) => g.id),
    );
    const unknown = groupIds.flatMap((id, i) =>
      found.has(id) ? [] : [{ message: `Group ${id} does not exist`, path: ['groupIds', i] }],
    );
    if (unknown.length) throw new BadRequestException(unknown);
    await tx.productGroup.deleteMany({ where: { productId } });
    await tx.productGroup.createMany({ data: ids.map((groupId) => ({ productId, groupId })) });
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
        m.pantsLength != null ||
        m.chestWidth != null,
    );
    await tx.sizeMeasure.createMany({
      data: filled.map((m) => ({
        productId,
        sizeId: m.sizeId,
        shirtLength: m.shirtLength ?? null,
        sleeveLength: m.sleeveLength ?? null,
        pantsLength: m.pantsLength ?? null,
        chestWidth: m.chestWidth ?? null,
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

  /** Puts a product at a place in the store (1 = first) and moves the others to make room. */
  async move(id: number, position: number) {
    await this.prisma.$transaction(async (tx) => {
      const ids = await this.orderedIds(tx);
      const from = ids.indexOf(id);
      if (from === -1) throw new NotFoundException(`Product ${id} not found`);
      ids.splice(from, 1);
      ids.splice(Math.min(position, ids.length + 1) - 1, 0, id);
      await this.renumber(tx, ids);
    });
    return { id, position: Math.min(position, await this.prisma.product.count()) };
  }

  private async orderedIds(tx: Prisma.TransactionClient | PrismaService) {
    const rows = await tx.product.findMany({
      orderBy: [{ position: 'asc' }, { id: 'desc' }],
      select: { id: true },
    });
    return rows.map((r) => r.id);
  }

  /** Writes places 1..n in this order, changing only the products whose place moved. */
  private async renumber(tx: Prisma.TransactionClient, ids: number[]) {
    const current = new Map(
      (await tx.product.findMany({ select: { id: true, position: true } })).map((p) => [p.id, p.position]),
    );
    for (const [i, id] of ids.entries()) {
      if (current.get(id) !== i + 1) {
        await tx.product.update({ where: { id }, data: { position: i + 1 }, select: { id: true } });
      }
    }
  }
}
