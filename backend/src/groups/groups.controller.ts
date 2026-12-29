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
import { Public } from '../auth/public.decorator.js';
import { idSchema } from '../common/schemas.js';
import {
  createGroupSchema,
  updateGroupSchema,
  type CreateGroupDto,
  type UpdateGroupDto,
} from './groups.schema.js';
import { GroupsService } from './groups.service.js';

@Controller('groups')
export class GroupsController {
  constructor(private readonly groups: GroupsService) {}

  @Public()
  @Get()
  findAll() {
    return this.groups.findAll();
  }

  @Public()
  @Get(':id')
  findOne(@Param('id', { schema: idSchema }) id: number) {
    return this.groups.findOne(id);
  }

  @Post()
  create(@Body({ schema: createGroupSchema }) dto: CreateGroupDto) {
    return this.groups.create(dto);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: updateGroupSchema }) dto: UpdateGroupDto,
  ) {
    return this.groups.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', { schema: idSchema }) id: number) {
    return this.groups.remove(id);
  }
}
