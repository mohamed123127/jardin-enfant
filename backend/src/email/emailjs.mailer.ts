import { Injectable, Logger } from '@nestjs/common';
import { AdminMailer } from './admin-mailer.js';
import type { OrderEmailParams } from './order-email.js';

const EMAILJS_URL = 'https://api.emailjs.com/api/v1.0/email/send';

@Injectable()
export class EmailJsMailer extends AdminMailer {
  private readonly logger = new Logger(EmailJsMailer.name);

  async sendNewOrder(params: OrderEmailParams) {
    const {
      EMAILJS_SERVICE_ID,
      EMAILJS_TEMPLATE_ID,
      EMAILJS_PUBLIC_KEY,
      EMAILJS_PRIVATE_KEY,
    } = process.env;
    if (!EMAILJS_SERVICE_ID || !EMAILJS_TEMPLATE_ID || !EMAILJS_PUBLIC_KEY) {
      this.logger.warn('EmailJS is not configured: the new order email is skipped');
      return;
    }
    const response = await fetch(EMAILJS_URL, {
      method: 'POST',
      // Without a User-Agent, EmailJS holds the request open instead of answering.
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'jardin-enfant-backend' },
      body: JSON.stringify({
        service_id: EMAILJS_SERVICE_ID,
        template_id: EMAILJS_TEMPLATE_ID,
        user_id: EMAILJS_PUBLIC_KEY,
        ...(EMAILJS_PRIVATE_KEY ? { accessToken: EMAILJS_PRIVATE_KEY } : {}),
        template_params: params,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      throw new Error(`EmailJS answered ${response.status}: ${await response.text()}`);
    }
  }
}
