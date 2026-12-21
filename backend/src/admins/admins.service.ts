import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { hashPassword } from '../auth/password.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateAdminDto, UpdateAdminDto } from './admins.schema.js';

// The password hash never leaves the backend.
const publicFields = {
  id: true,
  name: true,
  email: true,
  createdAt: true,
} as const;

@Injectable()
export class AdminsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.admin.findMany({
      orderBy: { id: 'asc' },
      select: publicFields,
    });
  }

  async create({ password, ...data }: CreateAdminDto) {
    return this.prisma.admin.create({
      data: { ...data, passwordHash: await hashPassword(password) },
      select: publicFields,
    });
  }

  async update(id: number, { password, ...data }: UpdateAdminDto) {
    await this.assertExists(id);
    return this.prisma.admin.update({
      where: { id },
      data: {
        ...data,
        ...(password ? { passwordHash: await hashPassword(password) } : {}),
      },
      select: publicFields,
    });
  }

  /** An admin cannot delete their own account, so there is always someone left to sign in. */
  async remove(id: number, currentAdminId: number) {
    if (id === currentAdminId) {
      throw new BadRequestException('You cannot delete your own account');
    }
    await this.assertExists(id);
    await this.prisma.admin.delete({ where: { id } });
  }

  private async assertExists(id: number) {
    const found = await this.prisma.admin.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!found) throw new NotFoundException(`Admin ${id} not found`);
  }
}
