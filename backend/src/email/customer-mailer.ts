export interface CustomerEmail {
  to: string;
  subject: string;
  title: string;
  message: string;
  /** The page where the customer stops the emails. Different for each customer. */
  unsubscribeUrl: string;
  /** Where mail apps send their one-click unsubscribe (List-Unsubscribe header). */
  oneClickUrl: string;
}

/** Sends a message to a customer who asked to be told. EmailJS in production, a fake in tests. */
export abstract class CustomerMailer {
  abstract send(email: CustomerEmail): Promise<void>;
}
