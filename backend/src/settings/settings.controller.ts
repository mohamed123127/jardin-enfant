import { Body, Controller, Get, Patch } from '@nestjs/common';
import { Public } from '../auth/public.decorator.js';
import { updateSettingsSchema, type UpdateSettingsDto } from './settings.schema.js';
import { SettingsService } from './settings.service.js';

@Controller('settings')
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  // The store reads the one switch it needs without an account.
  @Public()
  @Get('public')
  getPublic() {
    return this.settings.getPublic();
  }

  @Get()
  get() {
    return this.settings.get();
  }

  @Patch()
  update(@Body({ schema: updateSettingsSchema }) dto: UpdateSettingsDto) {
    return this.settings.update(dto);
  }
}
