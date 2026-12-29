import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TelegramMailer } from './telegram.mailer.js';

describe('TelegramMailer', () => {
  const env = { ...process.env };
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
    process.env.TELEGRAM_BOT_TOKEN = '123:abc';
    process.env.TELEGRAM_CHAT_ID = '-1001';
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    process.env = { ...env };
  });

  it('posts the order to the group as plain text, with the order link', async () => {
    fetchMock.mockResolvedValue({ ok: true });
    await new TelegramMailer().sendNewOrder({ message: 'COMMANDE #7', order_link: 'https://admin/orders' });
    const [url, init] = fetchMock.mock.calls[0] as [string, { body: string }];
    expect(url).toBe('https://api.telegram.org/bot123:abc/sendMessage');
    expect(JSON.parse(init.body)).toMatchObject({
      chat_id: '-1001',
      text: 'COMMANDE #7\n\nVoir la commande : https://admin/orders',
    });
    expect(JSON.parse(init.body)).not.toHaveProperty('parse_mode');
  });

  it('keeps the message under the Telegram limit', async () => {
    fetchMock.mockResolvedValue({ ok: true });
    await new TelegramMailer().sendNewOrder({ message: 'x'.repeat(6000), order_link: '' });
    const [, init] = fetchMock.mock.calls[0] as [string, { body: string }];
    expect(JSON.parse(init.body).text.length).toBeLessThanOrEqual(4096);
  });

  it('skips quietly when it is not configured', async () => {
    delete process.env.TELEGRAM_BOT_TOKEN;
    await new TelegramMailer().sendNewOrder({ message: 'a', order_link: '' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('fails when Telegram refuses, without the token in the error', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 400, text: async () => 'chat not found' });
    const error = await new TelegramMailer().sendNewOrder({ message: 'a', order_link: '' }).catch((e: Error) => e);
    expect(String(error)).toContain('chat not found');
    expect(String(error)).not.toContain('123:abc');
  });
});
