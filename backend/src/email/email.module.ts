import { Module } from '@nestjs/common';
import { AdminMailer } from './admin-mailer.js';
import { CustomerMailer } from './customer-mailer.js';
import { EmailJsCustomerMailer } from './emailjs-customer.mailer.js';
import { EmailJsMailer } from './emailjs.mailer.js';

@Module({
  providers: [
    { provide: AdminMailer, useClass: EmailJsMailer },
    { provide: CustomerMailer, useClass: EmailJsCustomerMailer },
  ],
  exports: [AdminMailer, CustomerMailer],
})
export class EmailModule {}
