import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import { Public } from '../auth/public.decorator.js';
import { idSchema } from '../common/schemas.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { updateWilayaSchema, type UpdateWilayaDto } from './wilayas.schema.js';

/** The 69 wilayas are fixed. Only their delivery fees can change. */
@Controller('wilayas')
export class WilayasController {
  constructor(private readonly prisma: PrismaService) {}

  // The checkout reads the fees without an account.
  @Public()
  @Get()
  findAll() {
    return this.prisma.wilaya.findMany({ orderBy: { id: 'asc' } });
  }

  @Patch(':id')
  update(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: updateWilayaSchema }) dto: UpdateWilayaDto,
  ) {
    return this.prisma.wilaya.update({ where: { id }, data: dto });
  }
}
