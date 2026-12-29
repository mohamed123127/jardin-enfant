import { Injectable, Logger } from '@nestjs/common';
import { AdminMailer } from './admin-mailer.js';
import type { OrderEmailParams } from './order-email.js';

/** Telegram refuses messages longer than 4096 characters. */
const MAX_LENGTH = 4000;

/** Tells the owner about a new order with a message from a Telegram bot in the owner's group. */
@Injectable()
export class TelegramMailer extends AdminMailer {
  private readonly logger = new Logger(TelegramMailer.name);

  async sendNewOrder(params: OrderEmailParams) {
    const { TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID } = process.env;
    if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
      this.logger.warn('Telegram is not configured: the new order message is skipped');
      return;
    }
    const link = params.order_link ? `\n\nVoir la commande : ${params.order_link}` : '';
    const text = `${(params.message ?? '').trim()}${link}`.slice(0, MAX_LENGTH);
    // Plain text, no parse mode: names and addresses can hold any character.
    const response = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: TELEGRAM_CHAT_ID,
        text,
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      // The body names the problem (bad chat id, bot kicked from the group...) and never holds the token.
      throw new Error(`Telegram answered ${response.status}: ${await response.text()}`);
    }
  }
}
