import { ServiceUnavailableException } from '@nestjs/common';
import { CustomerMailer, type CustomerEmail } from '../src/email/customer-mailer.js';
import { AdminMailer } from '../src/email/admin-mailer.js';
import type { OrderEmailParams } from '../src/email/order-email.js';
import type { PurchaseInput } from '../src/meta/purchase-event.js';
import { PurchaseReporter } from '../src/meta/purchase-reporter.js';

export class FakeAdminMailer extends AdminMailer {
  sent: OrderEmailParams[] = [];
  failing = false;

  async sendNewOrder(params: OrderEmailParams) {
    if (this.failing) throw new ServiceUnavailableException('Email is down');
    this.sent.push(params);
  }
}

export class FakeCustomerMailer extends CustomerMailer {
  sent: CustomerEmail[] = [];
  /** Emails that fail, by address. */
  failFor = new Set<string>();

  async send(email: CustomerEmail) {
    if (this.failFor.has(email.to)) throw new Error('Email is down');
    this.sent.push(email);
  }
}

export class FakePurchaseReporter extends PurchaseReporter {
  reported: PurchaseInput[] = [];
  failing = false;

  async reportPurchase(input: PurchaseInput) {
    if (this.failing) throw new ServiceUnavailableException('Meta is down');
    this.reported.push(input);
  }
}
