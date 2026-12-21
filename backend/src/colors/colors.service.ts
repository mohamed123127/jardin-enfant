import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateColorDto, UpdateColorDto } from './colors.schema.js';

@Injectable()
export class ColorsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.color.findMany({ orderBy: { id: 'asc' } });
  }

  async findOne(id: number) {
    const color = await this.prisma.color.findUnique({ where: { id } });
    if (!color) throw new NotFoundException(`Color ${id} not found`);
    return color;
  }

  create(data: CreateColorDto) {
    return this.prisma.color.create({ data });
  }

  update(id: number, data: UpdateColorDto) {
    return this.prisma.color.update({ where: { id }, data });
  }

  // A color used by a variant is refused by the database (409).
  // An image that uses the color keeps existing, its color link is cleared.
  async remove(id: number) {
    await this.prisma.color.delete({ where: { id } });
  }
}
