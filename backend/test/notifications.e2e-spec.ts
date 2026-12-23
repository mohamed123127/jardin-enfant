import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { NotificationSenderService } from '../src/notifications/notification-sender.service.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, resetDatabase } from './helpers.js';
import type { FakeCustomerMailer } from './fake-notifications.js';

describe('Notifications (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let mailer: FakeCustomerMailer;
  let sender: NotificationSenderService;
  const http = () => request(app.getHttpServer());
  const past = '2020-01-01T10:00:00+01:00';
  const future = '2099-01-01T10:00:00+01:00';
  const event = {
    type: 'store_opening',
    title: 'Opening',
    subject: 'We are open',
    message: 'Come and see',
    sendAt: future,
    active: true,
  };

  beforeAll(async () => {
    const test = await createTestApp();
    app = test.app;
    prisma = test.prisma;
    mailer = test.customerMailer;
    sender = app.get(NotificationSenderService);
  });
  beforeEach(async () => {
    await resetDatabase(prisma);
    mailer.sent = [];
    mailer.failFor.clear();
  });
  afterAll(() => app.close());

  it('creates events and keeps one active', async () => {
    await http().post('/notifications/events').send(event).expect(201);
    await http().post('/notifications/events').send({ ...event, type: 'promotion' }).expect(201);
    const list = (await http().get('/notifications/events').expect(200)).body;
    expect(list.filter((e: { active: boolean }) => e.active)).toHaveLength(1);
    await http().patch('/notifications/events/1').send({ active: true }).expect(200);
    const after = (await http().get('/notifications/events').expect(200)).body;
    expect(after.find((e: { id: number }) => e.id === 1).active).toBe(true);
    expect(after.find((e: { id: number }) => e.id === 2).active).toBe(false);
    await http().post('/notifications/events').send({ ...event, sendAt: 'tomorrow' }).expect(400);
  });

  it('signs an email up to the active event once', async () => {
    await http().get('/notifications/open').expect(200, { open: true });
    await http().post('/notifications/events').send(event).expect(201);
    await http().post('/notifications/subscribe').send({ email: ' A@B.com ' }).expect(200);
    await http().post('/notifications/subscribe').send({ email: 'a@b.com' }).expect(200);
    await http().post('/notifications/subscribe').send({ email: 'nope' }).expect(400);
    const signups = (await http().get('/notifications/events/1/signups').expect(200)).body;
    expect(signups.meta.total).toBe(1);
    expect(signups.data[0]).toMatchObject({ email: 'a@b.com', status: 'pending' });
    const [row] = (await http().get('/notifications/events').expect(200)).body;
    expect(row).toMatchObject({ signups: 1, pending: 1, sent: 0 });
  });

  it('keeps every email, even with no open event, and adds them to the next event', async () => {
    await http().post('/notifications/subscribe').send({ email: 'early@b.com' }).expect(200);
    await http().post('/notifications/subscribe').send({ email: 'EARLY@b.com' }).expect(200);
    const subscribers = (await http().get('/notifications/subscribers').expect(200)).body;
    expect(subscribers.meta.total).toBe(1);
    expect(subscribers.data[0].email).toBe('early@b.com');
    await http().post('/notifications/events').send(event).expect(201);
    const signups = (await http().get('/notifications/events/1/signups').expect(200)).body;
    expect(signups.data.map((s: { email: string }) => s.email)).toEqual(['early@b.com']);
    await http().delete(`/notifications/subscribers/${subscribers.data[0].id}`).expect(204);
    await http().delete(`/notifications/subscribers/${subscribers.data[0].id}`).expect(404);
    expect((await http().get('/notifications/events/1/signups').expect(200)).body.meta.total).toBe(0);
  });

  it('puts a personal unsubscribe link in every email and stops the emails when it is used', async () => {
    await http().post('/notifications/events').send(event).expect(201);
    await http().post('/notifications/subscribe').send({ email: 'a@b.com' }).expect(200);
    await http().post('/notifications/subscribe').send({ email: 'c@d.com' }).expect(200);
    const rows = await prisma.notifySubscriber.findMany({ orderBy: { id: 'asc' } });
    // The token is random, not the email, and never shown in the dashboard list.
    expect(rows[0]!.unsubscribeToken).toHaveLength(64);
    expect(rows[0]!.unsubscribeToken).not.toContain('a@b.com');
    const listed = (await http().get('/notifications/subscribers').expect(200)).body;
    expect(JSON.stringify(listed)).not.toContain(rows[0]!.unsubscribeToken);
    expect(listed.data[0]).toMatchObject({ isSubscribed: true });

    await http().post('/notifications/unsubscribe').send({ token: 'x'.repeat(64) }).expect(404);
    await http().post('/notifications/unsubscribe').send({ token: 'short' }).expect(400);
    await http().post('/notifications/unsubscribe').set('X-Test-Anonymous', '1').send({ token: rows[0]!.unsubscribeToken }).expect(200);
    // The mail app's own button posts to the one-click address, token in the query.
    await http().post(`/notifications/unsubscribe/one-click?token=${rows[1]!.unsubscribeToken}`).send('List-Unsubscribe=One-Click').expect(200);
    expect((await prisma.notifySubscriber.findUniqueOrThrow({ where: { id: rows[1]!.id } })).isSubscribed).toBe(false);
    await prisma.notifySubscriber.update({ where: { id: rows[1]!.id }, data: { isSubscribed: true, unsubscribedAt: null } });
    // Twice is fine.
    await http().post('/notifications/unsubscribe').send({ token: rows[0]!.unsubscribeToken }).expect(200);

    await http().patch('/notifications/events/1').send({ sendAt: past }).expect(200);
    await sender.sendDue();
    expect(mailer.sent.map((m) => m.to)).toEqual(['c@d.com']);
    expect(mailer.sent[0]!.unsubscribeUrl).toMatch(new RegExp(`/unsubscribe\\?token=${rows[1]!.unsubscribeToken}$`));

    // A new event skips the one who left, and signing up again brings them back.
    await http().post('/notifications/events').send({ ...event, title: 'Second' }).expect(201);
    expect((await http().get('/notifications/events/2/signups').expect(200)).body.meta.total).toBe(1);
    await http().post('/notifications/subscribe').send({ email: 'a@b.com' }).expect(200);
    expect((await prisma.notifySubscriber.findUniqueOrThrow({ where: { id: rows[0]!.id } })).isSubscribed).toBe(true);
  });

  it('sends on the date, once, to everyone', async () => {
    await http().post('/notifications/events').send(event).expect(201);
    await http().post('/notifications/subscribe').send({ email: 'a@b.com' }).expect(200);
    await http().post('/notifications/subscribe').send({ email: 'c@d.com' }).expect(200);
    await sender.sendDue();
    expect(mailer.sent).toHaveLength(0);

    await http().patch('/notifications/events/1').send({ sendAt: past }).expect(200);
    await sender.sendDue();
    expect(mailer.sent.map((m) => m.to).sort()).toEqual(['a@b.com', 'c@d.com']);
    expect(mailer.sent[0]).toMatchObject({ subject: 'We are open', message: 'Come and see' });
    await sender.sendDue();
    expect(mailer.sent).toHaveLength(2);
    const [row] = (await http().get('/notifications/events').expect(200)).body;
    expect(row).toMatchObject({ sent: 2, pending: 0 });
    expect(row.sentAt).not.toBeNull();
    // A sent event takes no more signups, but the email is still kept.
    await http().post('/notifications/subscribe').send({ email: 'late@b.com' }).expect(200);
    expect((await http().get('/notifications/events/1/signups').expect(200)).body.meta.total).toBe(2);
    expect((await http().get('/notifications/subscribers').expect(200)).body.meta.total).toBe(3);
  });

  it('tries a failing email again and marks it failed after three rounds, then retries on request', async () => {
    await http().post('/notifications/events').send({ ...event, sendAt: past }).expect(201);
    await http().post('/notifications/subscribe').send({ email: 'ok@b.com' }).expect(200);
    await http().post('/notifications/subscribe').send({ email: 'bad@b.com' }).expect(200);
    mailer.failFor.add('bad@b.com');
    await sender.sendDue();
    await sender.sendDue();
    let [row] = (await http().get('/notifications/events').expect(200)).body;
    expect(row).toMatchObject({ sent: 1, pending: 1, failed: 0 });
    expect(row.sentAt).toBeNull();
    await sender.sendDue();
    [row] = (await http().get('/notifications/events').expect(200)).body;
    expect(row).toMatchObject({ sent: 1, pending: 0, failed: 1 });
    expect(row.sentAt).not.toBeNull();

    mailer.failFor.clear();
    await http().post('/notifications/events/1/retry').expect(200, { retried: 1 });
    await sender.sendDue();
    expect(mailer.sent.map((m) => m.to)).toEqual(['ok@b.com', 'bad@b.com']);
  });

  it('deletes a signup and an event, and 404s unknown ones', async () => {
    await http().post('/notifications/events').send(event).expect(201);
    await http().post('/notifications/subscribe').send({ email: 'a@b.com' }).expect(200);
    await http().delete('/notifications/signups/1').expect(204);
    await http().delete('/notifications/signups/1').expect(404);
    await http().get('/notifications/events/9/signups').expect(404);
    await http().delete('/notifications/events/1').expect(204);
    await http().delete('/notifications/events/1').expect(404);
  });

  it('keeps the admin routes private', async () => {
    await http().get('/notifications/events').set('X-Test-Anonymous', '1').expect(403);
    await http().get('/notifications/open').set('X-Test-Anonymous', '1').expect(200);
  });
});
