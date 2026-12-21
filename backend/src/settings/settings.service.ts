import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { UpdateSettingsDto } from './settings.schema.js';

const SETTINGS_ID = 1;

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  /** The migration creates the row. */
  async get() {
    const { id: _id, ...settings } = await this.prisma.setting.findUniqueOrThrow({
      where: { id: SETTINGS_ID },
    });
    return settings;
  }

  async getPublic() {
    const { couponsEarning } = await this.get();
    return { couponsEarning };
  }

  async update(dto: UpdateSettingsDto) {
    await this.prisma.setting.update({ where: { id: SETTINGS_ID }, data: dto });
    return this.get();
  }
}
