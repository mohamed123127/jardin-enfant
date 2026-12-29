import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateGroupDto, UpdateGroupDto } from './groups.schema.js';

@Injectable()
export class GroupsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.group.findMany({ orderBy: { id: 'asc' } });
  }

  async findOne(id: number) {
    const group = await this.prisma.group.findUnique({ where: { id } });
    if (!group) throw new NotFoundException(`Group ${id} not found`);
    return group;
  }

  create(data: CreateGroupDto) {
    return this.prisma.group.create({ data });
  }

  update(id: number, data: UpdateGroupDto) {
    return this.prisma.group.update({ where: { id }, data });
  }

  // The products stay, they just leave the group.
  async remove(id: number) {
    await this.prisma.group.delete({ where: { id } });
  }
}
