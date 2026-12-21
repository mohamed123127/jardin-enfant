import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { validationException } from '../common/configure-app.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ImageStorage } from './image-storage.js';
import { isImagePathOf, newImagePath } from './image-path.js';
import type {
  CreateImageDto,
  ReorderImagesDto,
  UpdateImageDto,
} from './images.schema.js';

/** The gallery order: the admin's order, then oldest first. */
export const imageOrder = [
  { position: 'asc' },
  { id: 'asc' },
] satisfies Prisma.ImageOrderByWithRelationInput[];

@Injectable()
export class ImagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: ImageStorage,
  ) {}

  async createUploadLink(productId: number) {
    await this.assertProductExists(productId);
    const publicId = newImagePath(productId);
    return { path: publicId, ...this.storage.createUploadLink(publicId) };
  }

  async findAll(productId: number) {
    await this.assertProductExists(productId);
    return this.prisma.image.findMany({
      where: { productId },
      orderBy: imageOrder,
    });
  }

  async create(productId: number, dto: CreateImageDto) {
    await this.assertProductExists(productId);
    if (!isImagePathOf(productId, dto.path)) {
      throw validationException([
        {
          message: "Path must come from this product's upload link",
          path: ['path'],
        },
      ]);
    }
    if (dto.colorId != null) await this.assertColorExists(dto.colorId);
    if (!(await this.storage.exists(dto.path))) {
      throw validationException([
        { message: 'The file is not in the image storage', path: ['path'] },
      ]);
    }

    return this.prisma.$transaction(async (tx) => {
      // Two requests that both set a main image at once end with a 409:
      // the database allows only one main image per product.
      if (dto.isMain) {
        await tx.image.updateMany({
          where: { productId, isMain: true },
          data: { isMain: false },
        });
      }
      const last = await tx.image.aggregate({
        where: { productId },
        _max: { position: true },
      });
      return tx.image.create({
        data: {
          productId,
          position: (last._max.position ?? -1) + 1,
          path: dto.path,
          colorId: dto.colorId ?? null,
          isMain: dto.isMain,
        },
      });
    });
  }

  async update(productId: number, id: number, dto: UpdateImageDto) {
    if (dto.colorId != null) await this.assertColorExists(dto.colorId);
    return this.prisma.$transaction(async (tx) => {
      if (dto.isMain) {
        await tx.image.updateMany({
          where: { productId, isMain: true, id: { not: id } },
          data: { isMain: false },
        });
      }
      return tx.image.update({ where: { id, productId }, data: dto });
    });
  }

  /** `imageIds` lists every image of the product once, in the new order. Positions become 0..n-1. */
  async reorder(productId: number, { imageIds }: ReorderImagesDto) {
    await this.assertProductExists(productId);
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.image.findMany({
        where: { productId },
        select: { id: true },
      });
      const known = new Set(current.map((i) => i.id));
      if (
        imageIds.length !== known.size ||
        new Set(imageIds).size !== imageIds.length ||
        !imageIds.every((id) => known.has(id))
      ) {
        throw validationException([
          {
            message: 'Send every image of this product exactly once',
            path: ['imageIds'],
          },
        ]);
      }
      for (const [position, id] of imageIds.entries()) {
        await tx.image.update({ where: { id }, data: { position } });
      }
      return tx.image.findMany({ where: { productId }, orderBy: imageOrder });
    });
  }

  /** The file goes first. If the storage fails, the row stays and the delete can be retried. */
  async remove(productId: number, id: number) {
    const image = await this.prisma.image.findUnique({
      where: { id, productId },
    });
    if (!image) throw new NotFoundException(`Image ${id} not found`);
    await this.storage.delete(image.path);
    await this.prisma.image.deleteMany({ where: { id } });
  }

  private async assertProductExists(id: number) {
    const found = await this.prisma.product.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!found) throw new NotFoundException(`Product ${id} not found`);
  }

  private async assertColorExists(id: number) {
    const found = await this.prisma.color.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!found) {
      throw validationException([
        { message: `Color ${id} not found`, path: ['colorId'] },
      ]);
    }
  }
}
