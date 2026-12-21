export interface CustomerEmail {
  to: string;
  subject: string;
  title: string;
  message: string;
}

/** Sends a message to a customer who asked to be told. EmailJS in production, a fake in tests. */
export abstract class CustomerMailer {
  abstract send(email: CustomerEmail): Promise<void>;
}
