import { Injectable } from '@nestjs/common';
import { CustomerMailer, type CustomerEmail } from './customer-mailer.js';

const EMAILJS_URL = 'https://api.emailjs.com/api/v1.0/email/send';

/**
 * Template fields: to_email (also sent as email), subject, title, message, store_url.
 * Can use its own EmailJS account: EMAILJS_NOTIFY_SERVICE_ID, EMAILJS_NOTIFY_PUBLIC_KEY and
 * EMAILJS_NOTIFY_PRIVATE_KEY, each falling back to the shared EMAILJS_ one.
 * Without a template this throws, so the signup stays pending and is tried again.
 */
@Injectable()
export class EmailJsCustomerMailer extends CustomerMailer {
  async send({ to, subject, title, message, unsubscribeUrl }: CustomerEmail) {
    const env = process.env;
    const serviceId = env.EMAILJS_NOTIFY_SERVICE_ID || env.EMAILJS_SERVICE_ID;
    const templateId = env.EMAILJS_NOTIFY_TEMPLATE_ID;
    const publicKey = env.EMAILJS_NOTIFY_PUBLIC_KEY || env.EMAILJS_PUBLIC_KEY;
    const privateKey = env.EMAILJS_NOTIFY_PUBLIC_KEY
      ? env.EMAILJS_NOTIFY_PRIVATE_KEY
      : env.EMAILJS_PRIVATE_KEY;
    if (!serviceId || !templateId || !publicKey) {
      throw new Error('EmailJS is not configured for customer emails (EMAILJS_NOTIFY_TEMPLATE_ID)');
    }
    const response = await fetch(EMAILJS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'jardin-enfant-backend' },
      body: JSON.stringify({
        service_id: serviceId,
        template_id: templateId,
        user_id: publicKey,
        ...(privateKey ? { accessToken: privateKey } : {}),
        template_params: {
          to_email: to,
          email: to,
          subject,
          title,
          message,
          store_url: env.STORE_URL ?? '',
          unsubscribe_url: unsubscribeUrl,
        },
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      throw new Error(`EmailJS answered ${response.status}: ${await response.text()}`);
    }
  }
}
