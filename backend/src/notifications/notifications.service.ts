import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { toPage, toSkipTake } from '../common/pagination.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  CreateEventDto,
  SignupListQuery,
  SubscribeDto,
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
      return tx.notifyEvent.create({ data: dto });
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
      return tx.notifyEvent.update({ where: { id }, data: { ...dto, ...reopen } });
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

  /** Whether the coming-soon page can ask for an email. */
  async isOpen() {
    return { open: (await this.activeEvent()) != null };
  }

  /**
   * Signs the email up to the active event. The same email twice is accepted
   * and kept once, so the answer never tells who is already on the list.
   */
  async subscribe({ email }: SubscribeDto) {
    const event = await this.activeEvent();
    if (!event) throw new ConflictException('No event takes signups right now');
    await this.prisma.notifySignup.createMany({
      data: [{ eventId: event.id, email }],
      skipDuplicates: true,
    });
    return { ok: true };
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
