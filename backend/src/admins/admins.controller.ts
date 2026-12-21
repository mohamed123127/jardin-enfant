import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { CurrentAdmin, type SessionAdmin } from '../auth/current-admin.decorator.js';
import { idSchema } from '../common/schemas.js';
import {
  createAdminSchema,
  updateAdminSchema,
  type CreateAdminDto,
  type UpdateAdminDto,
} from './admins.schema.js';
import { AdminsService } from './admins.service.js';

@Controller('admins')
export class AdminsController {
  constructor(private readonly admins: AdminsService) {}

  @Get()
  findAll() {
    return this.admins.findAll();
  }

  @Post()
  create(@Body({ schema: createAdminSchema }) dto: CreateAdminDto) {
    return this.admins.create(dto);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: updateAdminSchema }) dto: UpdateAdminDto,
  ) {
    return this.admins.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @Param('id', { schema: idSchema }) id: number,
    @CurrentAdmin() admin: SessionAdmin,
  ) {
    return this.admins.remove(id, admin.id);
  }
}
