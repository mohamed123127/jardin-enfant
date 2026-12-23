import { Injectable, NotFoundException } from '@nestjs/common';
import { toPage, toSkipTake } from '../common/pagination.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  CreateEventDto,
  SignupListQuery,
  SubscribeDto,
  UnsubscribeDto,
  UpdateEventDto,
} from './notifications.schema.js';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async findEvents() {
    const [events, counts] = await Promise.all([
      this.prisma.notifyEvent.findMany({ orderBy: [{ sendAt: 'desc' }, { id: 'desc' }] }),
      this.prisma.notifySignup.groupBy({ by: ['eventId', 'status'], _count: { _all: true } }),
    ]);
    return events.map((event) => {
      const of = (status: string) =>
        counts.find((c) => c.eventId === event.id && c.status === status)?._count._all ?? 0;
      const pending = of('pending');
      const sent = of('sent');
      const failed = of('failed');
      return { ...event, signups: pending + sent + failed, pending, sent, failed };
    });
  }

  async createEvent(dto: CreateEventDto) {
    return this.prisma.$transaction(async (tx) => {
      if (dto.active) await tx.notifyEvent.updateMany({ data: { active: false } });
      const event = await tx.notifyEvent.create({ data: dto });
      await this.addSubscribers(tx, event.id);
      return event;
    });
  }

  async updateEvent(id: number, dto: UpdateEventDto) {
    await this.assertEvent(id);
    return this.prisma.$transaction(async (tx) => {
      if (dto.active) {
        await tx.notifyEvent.updateMany({ where: { id: { not: id } }, data: { active: false } });
      }
      // A new send date for an event that already went out sends the people who signed up since.
      const reopen = dto.sendAt ? { sentAt: null } : {};
      const event = await tx.notifyEvent.update({ where: { id }, data: { ...dto, ...reopen } });
      if (dto.active || dto.sendAt) await this.addSubscribers(tx, id);
      return event;
    });
  }

  async removeEvent(id: number) {
    await this.assertEvent(id);
    await this.prisma.notifyEvent.delete({ where: { id } });
  }

  /** Failed emails go back to waiting, and the event is looked at again on the next round. */
  async retryFailed(id: number) {
    await this.assertEvent(id);
    const { count } = await this.prisma.notifySignup.updateMany({
      where: { eventId: id, status: 'failed' },
      data: { status: 'pending', attempts: 0, error: null },
    });
    if (count > 0) await this.prisma.notifyEvent.update({ where: { id }, data: { sentAt: null } });
    return { retried: count };
  }

  async findSignups(eventId: number, query: SignupListQuery) {
    await this.assertEvent(eventId);
    const where = { eventId };
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.notifySignup.count({ where }),
      this.prisma.notifySignup.findMany({
        where,
        ...toSkipTake(query),
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
    ]);
    return toPage(rows, total, query);
  }

  async removeSignup(id: number) {
    try {
      await this.prisma.notifySignup.delete({ where: { id } });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw new NotFoundException(`Signup ${id} not found`);
      }
      throw error;
    }
  }

  /** The coming-soon page always asks for an email: they are kept even when no event is open. */
  async isOpen() {
    return { open: true };
  }

  /**
   * Keeps the email for good, and signs it up to the active event if there is
   * one. The same email twice is accepted and kept once, so the answer never
   * tells who is already on the list.
   */
  async subscribe({ email }: SubscribeDto) {
    // Someone who had left and signs up again wants the emails again.
    await this.prisma.notifySubscriber.upsert({
      where: { email },
      create: { email },
      update: { isSubscribed: true, unsubscribedAt: null },
    });
    const event = await this.activeEvent();
    if (event) {
      await this.prisma.notifySignup.createMany({
        data: [{ eventId: event.id, email }],
        skipDuplicates: true,
      });
    }
    return { ok: true };
  }

  /**
   * The link in every email. The token is secret and tied to one email, so
   * knowing it is the proof. Saying it twice is fine. The emails still
   * waiting for this address are cancelled.
   */
  async unsubscribe({ token }: UnsubscribeDto) {
    const subscriber = await this.prisma.notifySubscriber.findUnique({
      where: { unsubscribeToken: token },
    });
    if (!subscriber) throw new NotFoundException('This link is not valid');
    await this.prisma.$transaction([
      this.prisma.notifySubscriber.update({
        where: { id: subscriber.id },
        data: {
          isSubscribed: false,
          unsubscribedAt: subscriber.unsubscribedAt ?? new Date(),
        },
      }),
      this.prisma.notifySignup.deleteMany({
        where: { email: subscriber.email, status: 'pending' },
      }),
    ]);
    return { ok: true };
  }

  async findSubscribers(query: SignupListQuery) {
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.notifySubscriber.count(),
      this.prisma.notifySubscriber.findMany({
        ...toSkipTake(query),
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        // The unsubscribe token is a secret of the email link, never listed.
        select: { id: true, email: true, isSubscribed: true, unsubscribedAt: true, createdAt: true },
      }),
    ]);
    return toPage(rows, total, query);
  }

  async removeSubscriber(id: number) {
    try {
      await this.prisma.$transaction(async (tx) => {
        const subscriber = await tx.notifySubscriber.delete({ where: { id } });
        // Emails still waiting to be sent are cancelled with it.
        await tx.notifySignup.deleteMany({ where: { email: subscriber.email, status: 'pending' } });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw new NotFoundException(`Subscriber ${id} not found`);
      }
      throw error;
    }
  }

  /** Everyone who ever left an email is waiting for the event. */
  private async addSubscribers(tx: Prisma.TransactionClient, eventId: number) {
    const subscribers = await tx.notifySubscriber.findMany({
      where: { isSubscribed: true },
      select: { email: true },
    });
    if (subscribers.length === 0) return;
    await tx.notifySignup.createMany({
      data: subscribers.map(({ email }) => ({ eventId, email })),
      skipDuplicates: true,
    });
  }

  private activeEvent() {
    return this.prisma.notifyEvent.findFirst({
      where: { active: true, sentAt: null },
      orderBy: { id: 'desc' },
    });
  }

  private async assertEvent(id: number) {
    const found = await this.prisma.notifyEvent.findUnique({ where: { id }, select: { id: true } });
    if (!found) throw new NotFoundException(`Event ${id} not found`);
  }
}
