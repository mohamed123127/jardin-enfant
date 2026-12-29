import { Module } from '@nestjs/common';
import { AdminMailer } from './admin-mailer.js';
import { CustomerMailer } from './customer-mailer.js';
import { EmailJsCustomerMailer } from './emailjs-customer.mailer.js';
import { ResendCustomerMailer } from './resend-customer.mailer.js';
import { TelegramMailer } from './telegram.mailer.js';

@Module({
  providers: [
    // The owner hears about new orders in a Telegram group.
    { provide: AdminMailer, useClass: TelegramMailer },
    // Resend when its key is set (the store's own domain, fewer spam folders), EmailJS otherwise.
    {
      provide: CustomerMailer,
      useFactory: () =>
        process.env.RESEND_API_KEY ? new ResendCustomerMailer() : new EmailJsCustomerMailer(),
    },
  ],
  exports: [AdminMailer, CustomerMailer],
})
export class EmailModule {}
