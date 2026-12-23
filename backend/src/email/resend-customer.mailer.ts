import { Injectable } from '@nestjs/common';
import { customerEmailHtml, customerEmailText } from './customer-email-html.js';
import { CustomerMailer, type CustomerEmail } from './customer-mailer.js';

const RESEND_URL = 'https://api.resend.com/emails';

/**
 * Sends with Resend from the store's own domain (RESEND_API_KEY, RESEND_FROM such as
 * "Jardin d'Enfants <contact@jardin-enfant.com>", optional RESEND_REPLY_TO).
 * Every email has an HTML and a text part and the List-Unsubscribe headers,
 * with the one-click form mail apps use for their "Unsubscribe" button.
 */
@Injectable()
export class ResendCustomerMailer extends CustomerMailer {
  async send(email: CustomerEmail) {
    const env = process.env;
    const apiKey = env.RESEND_API_KEY;
    const from = env.RESEND_FROM;
    if (!apiKey || !from) throw new Error('Resend is not configured (RESEND_API_KEY, RESEND_FROM)');
    const storeUrl = env.STORE_URL ?? '';
    const response = await fetch(RESEND_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'User-Agent': 'jardin-enfant-backend',
      },
      body: JSON.stringify({
        from,
        to: [email.to],
        subject: email.subject,
        html: customerEmailHtml(email, storeUrl),
        text: customerEmailText(email, storeUrl),
        ...(env.RESEND_REPLY_TO ? { reply_to: env.RESEND_REPLY_TO } : {}),
        headers: email.oneClickUrl
          ? {
              'List-Unsubscribe': `<${email.oneClickUrl}>`,
              'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
            }
          : {},
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      throw new Error(`Resend answered ${response.status}: ${await response.text()}`);
    }
  }
}
