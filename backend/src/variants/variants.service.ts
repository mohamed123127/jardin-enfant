import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { validationException } from '../common/configure-app.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { MAX_VARIANT_NUMBER, variantBarcode } from '../products/barcode.js';
import { toVariantDto } from './variant.dto.js';
import type { CreateVariantDto, UpdateVariantDto } from './variants.schema.js';

const withRelations = { size: true, color: true } as const;

@Injectable()
export class VariantsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(productId: number) {
    await this.assertProductExists(productId);
    const rows = await this.prisma.variant.findMany({
      where: { productId },
      orderBy: { id: 'asc' },
      include: withRelations,
    });
    return rows.map(toVariantDto);
  }

  async create(productId: number, dto: CreateVariantDto) {
    const row = await this.prisma.$transaction(async (tx) => {
      // Take the next variant number. This locks the product row until the
      // transaction ends, so two requests can never get the same number,
      // and a failure below gives the number back.
      const taken = await tx.product.updateMany({
        where: { id: productId, lastVariantNumber: { lt: MAX_VARIANT_NUMBER } },
        data: { lastVariantNumber: { increment: 1 } },
      });
      if (taken.count === 0) {
        await this.assertProductExists(productId, tx);
        throw new ConflictException(
          `A product can have at most ${MAX_VARIANT_NUMBER} variants`,
        );
      }
      const product = await tx.product.findUniqueOrThrow({
        where: { id: productId },
        select: { barcode: true, lastVariantNumber: true },
      });

      const [size, color] = await Promise.all([
        tx.size.findUnique({ where: { id: dto.sizeId } }),
        tx.color.findUnique({ where: { id: dto.colorId } }),
      ]);
      if (!size || !color) {
        throw validationException([
          ...(size
            ? []
            : [{ message: `Size ${dto.sizeId} not found`, path: ['sizeId'] }]),
          ...(color
            ? []
            : [
                {
                  message: `Color ${dto.colorId} not found`,
                  path: ['colorId'],
                },
              ]),
        ]);
      }

      // The age range needs one unit per product.
      const otherUnit = await tx.variant.findFirst({
        where: { productId, size: { unitName: { not: size.unitName } } },
        select: { id: true },
      });
      if (otherUnit) {
        throw new ConflictException(
          `This product's sizes are not in ${size.unitName}. A product cannot mix months and years`,
        );
      }

      return tx.variant.create({
        data: {
          productId,
          sizeId: size.id,
          colorId: color.id,
          stock: dto.stock,
          barcode: BigInt(
            variantBarcode(product.barcode, product.lastVariantNumber),
          ),
        },
        include: withRelations,
      });
    });
    return toVariantDto(row);
  }

  async update(productId: number, id: number, dto: UpdateVariantDto) {
    const row = await this.prisma.variant.update({
      where: { id, productId },
      data: { stock: dto.stock },
      include: withRelations,
    });
    return toVariantDto(row);
  }

  async remove(productId: number, id: number) {
    await this.prisma.$transaction(async (tx) => {
      const gone = await tx.variant.delete({ where: { id, productId } });
      // The measurements of a size the product no longer has would show to visitors.
      const left = await tx.variant.count({ where: { productId, sizeId: gone.sizeId } });
      if (left === 0) {
        await tx.sizeMeasure.deleteMany({ where: { productId, sizeId: gone.sizeId } });
      }
    });
  }

  private async assertProductExists(
    id: number,
    db: Pick<PrismaService, 'product'> = this.prisma,
  ) {
    const found = await db.product.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!found) throw new NotFoundException(`Product ${id} not found`);
  }
}
