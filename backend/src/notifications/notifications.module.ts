import { Module } from '@nestjs/common';
import { EmailModule } from '../email/email.module.js';
import { NotificationSenderService } from './notification-sender.service.js';
import { NotificationsController } from './notifications.controller.js';
import { NotificationsService } from './notifications.service.js';

@Module({
  imports: [EmailModule],
  controllers: [NotificationsController],
  providers: [NotificationsService, NotificationSenderService],
})
export class NotificationsModule {}
