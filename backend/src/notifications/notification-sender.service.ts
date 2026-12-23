import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { CustomerMailer } from '../email/customer-mailer.js';
import { PrismaService } from '../prisma/prisma.service.js';

const ROUND_MS = 60_000;
export const MAX_ATTEMPTS = 3;
/** EmailJS allows about one request a second. */
const PAUSE_MS = process.env.NODE_ENV === 'test' ? 0 : 1_100;
const BATCH = 50;

const wait = (ms: number) => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve());

/** Sends the email of each event whose date has come, one signup at a time. */
@Injectable()
export class NotificationSenderService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(NotificationSenderService.name);
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: CustomerMailer,
  ) {}

  onApplicationBootstrap() {
    if (process.env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => {
      this.sendDue().catch((error: unknown) =>
        this.logger.error(`Sending notifications failed: ${String(error)}`),
      );
    }, ROUND_MS);
    this.timer.unref();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  /**
   * One round: for every event past its date with people waiting, send up to a
   * batch. An email that fails is tried again on a later round, and is marked
   * failed after MAX_ATTEMPTS. The event is done when nobody is waiting.
   */
  async sendDue(now = new Date()) {
    if (this.running) return;
    this.running = true;
    try {
      const events = await this.prisma.notifyEvent.findMany({
        where: { sendAt: { lte: now }, sentAt: null },
        orderBy: { sendAt: 'asc' },
      });
      for (const event of events) {
        const waiting = await this.prisma.notifySignup.findMany({
          where: { eventId: event.id, status: 'pending' },
          orderBy: { id: 'asc' },
          take: BATCH,
        });
        // The backend's own public address: mail apps post to it from their unsubscribe button.
        const api = (process.env.PUBLIC_API_URL ?? '').replace(/\/$/, '');
        const subscribers = new Map(
          (
            await this.prisma.notifySubscriber.findMany({
              where: { email: { in: waiting.map((s) => s.email) } },
            })
          ).map((s) => [s.email, s]),
        );
        for (const signup of waiting) {
          try {
            // Every email carries its own unsubscribe link. Someone who left is skipped.
            const subscriber =
              subscribers.get(signup.email) ??
              (await this.prisma.notifySubscriber.create({ data: { email: signup.email } }));
            if (!subscriber.isSubscribed) {
              await this.prisma.notifySignup.delete({ where: { id: signup.id } });
              continue;
            }
            await this.mailer.send({
              oneClickUrl: api ? `${api}/notifications/unsubscribe/one-click?token=${subscriber.unsubscribeToken}` : '',
              unsubscribeUrl: `${(process.env.STORE_URL ?? '').replace(/\/$/, '')}/unsubscribe?token=${subscriber.unsubscribeToken}`,
              to: signup.email,
              subject: event.subject,
              title: event.title,
              message: event.message,
            });
            await this.prisma.notifySignup.update({
              where: { id: signup.id },
              data: { status: 'sent', sentAt: new Date(), error: null },
            });
          } catch (error) {
            const attempts = signup.attempts + 1;
            await this.prisma.notifySignup.update({
              where: { id: signup.id },
              data: {
                attempts,
                error: String(error).slice(0, 300),
                status: attempts >= MAX_ATTEMPTS ? 'failed' : 'pending',
              },
            });
          }
          await wait(PAUSE_MS);
        }
        const left = await this.prisma.notifySignup.count({
          where: { eventId: event.id, status: 'pending' },
        });
        if (left === 0) {
          await this.prisma.notifyEvent.update({ where: { id: event.id }, data: { sentAt: new Date() } });
        }
      }
    } finally {
      this.running = false;
    }
  }
}
