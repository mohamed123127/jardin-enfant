import { Injectable, NotFoundException } from '@nestjs/common';
import { validationException } from '../common/configure-app.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateSizeDto, UpdateSizeDto } from './sizes.schema.js';

@Injectable()
export class SizesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.size.findMany({
      orderBy: [{ order: 'asc' }, { id: 'asc' }],
    });
  }

  async findOne(id: number) {
    const size = await this.prisma.size.findUnique({ where: { id } });
    if (!size) throw new NotFoundException(`Size ${id} not found`);
    return size;
  }

  create(data: CreateSizeDto) {
    return this.prisma.size.create({ data });
  }

  async update(id: number, data: UpdateSizeDto) {
    // Sending only one end of the range: check it against the stored other end.
    if ((data.name === undefined) !== (data.maxName === undefined)) {
      const current = await this.findOne(id);
      const name = data.name ?? current.name;
      const maxName = data.maxName ?? current.maxName;
      if (maxName < name) {
        throw validationException([
          {
            message: 'maxName must be greater than or equal to name',
            path: ['maxName'],
          },
        ]);
      }
    }
    return this.prisma.size.update({ where: { id }, data });
  }

  // A size used by a variant is refused by the database (409).
  async remove(id: number) {
    await this.prisma.size.delete({ where: { id } });
  }
}
