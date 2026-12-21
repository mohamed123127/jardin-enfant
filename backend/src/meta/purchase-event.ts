import { createHash } from 'node:crypto';

export interface PurchaseTracking {
  fbp?: string;
  fbc?: string;
  clientIp?: string;
  userAgent?: string;
  sourceUrl?: string;
}

export interface PurchaseInput {
  id: number;
  createdAt: Date;
  customerName: string;
  /** Local format: 0550123456. */
  phone: string;
  commune: string;
  wilayaName: string;
  total: number;
  items: { productId: number | null; quantity: number; unitPrice: number }[];
  tracking?: PurchaseTracking;
}

const sha256 = (value: string) =>
  createHash('sha256').update(value).digest('hex');

const clean = (value: string) => value.trim().toLowerCase();

/** 0550123456 becomes 213550123456. */
export const internationalPhone = (local: string) =>
  `213${local.replace(/\D/g, '').replace(/^0/, '')}`;

/** Customer data as the Conversions API wants it: hashed, except the browser ids, IP and user agent. */
export function buildUserData(input: PurchaseInput) {
  const phone = internationalPhone(input.phone);
  const [first, ...rest] = clean(input.customerName).split(/\s+/);
  const { fbp, fbc, clientIp, userAgent } = input.tracking ?? {};
  return {
    ph: [sha256(phone)],
    fn: [sha256(first ?? '')],
    ...(rest.length > 0 ? { ln: [sha256(rest.join(' '))] } : {}),
    ct: [sha256(clean(input.commune))],
    st: [sha256(clean(input.wilayaName))],
    country: [sha256('dz')],
    external_id: [sha256(phone)],
    ...(fbp ? { fbp } : {}),
    ...(fbc ? { fbc } : {}),
    ...(clientIp ? { client_ip_address: clientIp } : {}),
    ...(userAgent ? { client_user_agent: userAgent } : {}),
  };
}

/** The same id as the browser Pixel, so Meta counts the purchase once. */
export const purchaseEventId = (orderId: number) => `purchase_${orderId}`;

export function buildPurchasePayload(
  input: PurchaseInput,
  testEventCode?: string,
) {
  const contents = input.items.flatMap((item) =>
    item.productId === null
      ? []
      : [{ id: String(item.productId), quantity: item.quantity, item_price: item.unitPrice }],
  );
  return {
    data: [
      {
        event_name: 'Purchase',
        event_time: Math.floor(input.createdAt.getTime() / 1000),
        event_id: purchaseEventId(input.id),
        action_source: 'website',
        ...(input.tracking?.sourceUrl
          ? { event_source_url: input.tracking.sourceUrl }
          : {}),
        user_data: buildUserData(input),
        custom_data: {
          currency: 'DZD',
          value: input.total,
          content_type: 'product',
          content_ids: contents.map((content) => content.id),
          contents,
          num_items: input.items.reduce((sum, item) => sum + item.quantity, 0),
        },
      },
    ],
    ...(testEventCode ? { test_event_code: testEventCode } : {}),
  };
}
