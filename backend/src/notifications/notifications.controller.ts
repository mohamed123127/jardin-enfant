import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../auth/public.decorator.js';
import { idSchema } from '../common/schemas.js';
import { LIMITS } from '../security/security.module.js';
import {
  createEventSchema,
  signupListQuerySchema,
  subscribeSchema,
  unsubscribeSchema,
  updateEventSchema,
  type CreateEventDto,
  type SignupListQuery,
  type SubscribeDto,
  type UnsubscribeDto,
  type UpdateEventDto,
} from './notifications.schema.js';
import { NotificationsService } from './notifications.service.js';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Public()
  @Get('open')
  isOpen() {
    return this.notifications.isOpen();
  }

  @Public()
  @Throttle(LIMITS.subscribe)
  @Post('subscribe')
  @HttpCode(200)
  subscribe(@Body({ schema: subscribeSchema }) dto: SubscribeDto) {
    return this.notifications.subscribe(dto);
  }

  @Public()
  @Throttle(LIMITS.subscribe)
  @Post('unsubscribe')
  @HttpCode(200)
  unsubscribe(@Body({ schema: unsubscribeSchema }) dto: UnsubscribeDto) {
    return this.notifications.unsubscribe(dto);
  }

  /**
   * The List-Unsubscribe-Post of the emails: Gmail and others call it from their
   * "Unsubscribe" button, with the token in the address and a form body.
   */
  @Public()
  @Post('unsubscribe/one-click')
  @HttpCode(200)
  unsubscribeOneClick(@Query({ schema: unsubscribeSchema }) dto: UnsubscribeDto) {
    return this.notifications.unsubscribe(dto);
  }

  @Get('events')
  findEvents() {
    return this.notifications.findEvents();
  }

  @Post('events')
  createEvent(@Body({ schema: createEventSchema }) dto: CreateEventDto) {
    return this.notifications.createEvent(dto);
  }

  @Patch('events/:id')
  updateEvent(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: updateEventSchema }) dto: UpdateEventDto,
  ) {
    return this.notifications.updateEvent(id, dto);
  }

  @Delete('events/:id')
  @HttpCode(204)
  removeEvent(@Param('id', { schema: idSchema }) id: number) {
    return this.notifications.removeEvent(id);
  }

  @Post('events/:id/retry')
  @HttpCode(200)
  retry(@Param('id', { schema: idSchema }) id: number) {
    return this.notifications.retryFailed(id);
  }

  @Get('events/:id/signups')
  findSignups(
    @Param('id', { schema: idSchema }) id: number,
    @Query({ schema: signupListQuerySchema }) query: SignupListQuery,
  ) {
    return this.notifications.findSignups(id, query);
  }

  @Get('subscribers')
  findSubscribers(@Query({ schema: signupListQuerySchema }) query: SignupListQuery) {
    return this.notifications.findSubscribers(query);
  }

  @Delete('subscribers/:id')
  @HttpCode(204)
  removeSubscriber(@Param('id', { schema: idSchema }) id: number) {
    return this.notifications.removeSubscriber(id);
  }

  @Delete('signups/:id')
  @HttpCode(204)
  removeSignup(@Param('id', { schema: idSchema }) id: number) {
    return this.notifications.removeSignup(id);
  }
}
