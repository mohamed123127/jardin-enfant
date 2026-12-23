import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { customerEmailHtml, customerEmailText } from './customer-email-html.js';
import { ResendCustomerMailer } from './resend-customer.mailer.js';

const email = {
  to: 'a@b.com',
  subject: 'Ouverture',
  title: 'On ouvre <3',
  message: 'Première ligne\nDeuxième\n\nAutre paragraphe',
  unsubscribeUrl: 'https://shop.test/unsubscribe?token=T',
  oneClickUrl: 'https://api.test/notifications/unsubscribe/one-click?token=T',
};

describe('customer email', () => {
  it('escapes the text, keeps paragraphs and carries the unsubscribe link in both languages', () => {
    const html = customerEmailHtml(email, 'https://shop.test');
    expect(html).toContain('On ouvre &lt;3');
    expect(html).toContain('Première ligne<br>Deuxième');
    expect(html.match(/unsubscribe\?token=T/g)).toHaveLength(2);
    expect(html).toContain('Se désabonner');
    expect(html).toContain('إلغاء الاشتراك');
    expect(customerEmailText(email, 'https://shop.test')).toContain('Se désabonner : https://shop.test/unsubscribe?token=T');
  });
});

describe('ResendCustomerMailer', () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    process.env.RESEND_API_KEY = 're_test';
    process.env.RESEND_FROM = "Jardin d'Enfants <contact@shop.test>";
    fetchMock.mockResolvedValue({ ok: true, text: async () => '' });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
    delete process.env.RESEND_API_KEY;
    delete process.env.RESEND_FROM;
  });

  it('sends HTML, text and the one-click List-Unsubscribe headers', async () => {
    await new ResendCustomerMailer().send(email);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://api.resend.com/emails');
    expect(init.headers.Authorization).toBe('Bearer re_test');
    const body = JSON.parse(init.body);
    expect(body.to).toEqual(['a@b.com']);
    expect(body.from).toContain('contact@shop.test');
    expect(body.html).toContain('<html');
    expect(body.text).toContain('Deuxième');
    expect(body.headers).toEqual({
      'List-Unsubscribe': '<https://api.test/notifications/unsubscribe/one-click?token=T>',
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    });
  });

  it('fails when Resend refuses, so the email is tried again', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 403, text: async () => 'domain not verified' });
    await expect(new ResendCustomerMailer().send(email)).rejects.toThrow('Resend answered 403');
  });
});
