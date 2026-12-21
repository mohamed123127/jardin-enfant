import {
  buildPurchasePayload,
  buildUserData,
  internationalPhone,
  type PurchaseInput,
} from './purchase-event.js';

const PHONE_HASH = '0f69ea09427aa9bd3d0d81d182933184761ff23811f1f0aad6e6e4baddc3a9de';

const order: PurchaseInput = {
  id: 42,
  createdAt: new Date('2026-12-04T10:00:00Z'),
  customerName: '  Amina Benali ',
  phone: '0550123456',
  commune: ' Bab Ezzouar',
  wilayaName: 'Alger',
  total: 4600,
  items: [
    { productId: 7, quantity: 2, unitPrice: 2000 },
    { productId: 9, quantity: 1, unitPrice: 600 },
  ],
  tracking: {
    fbp: 'fb.1.1.2',
    fbc: 'fb.1.1.3',
    clientIp: '1.2.3.4',
    userAgent: 'Mozilla',
    sourceUrl: 'https://shop.test/checkout',
  },
};

describe('meta purchase event', () => {
  it('turns a local phone into the international one', () => {
    expect(internationalPhone('0550123456')).toBe('213550123456');
    expect(internationalPhone('0661 23 45 67')).toBe('213661234567');
  });

  it('hashes the customer data after lowercasing and trimming it', () => {
    const user = buildUserData(order);
    expect(user.ph).toEqual([PHONE_HASH]);
    expect(user.external_id).toEqual([PHONE_HASH]);
    expect(user.fn).toEqual(['f487dfce9b26319491f0cee1503257548d2ee2ef39dade348ec280aa60129d62']);
    expect(user.ln).toEqual(['cbf639d625d373b0cb767a553cd1a5e6c72a0224080f8187913d3067370db914']);
    expect(user.ct).toEqual(['97b1387c4757992998391849d0e445c5f37da4553e28d624b4227264505975c1']);
    expect(user.st).toEqual(['4ec704e8376f6876b2f57908909612249a4b224d90428d6dedf54f0c5901e50b']);
    expect(user.country).toEqual(['2a92270185a50d8020949f2cfb2125d1af1c2bd3dd92eada9210fcdb5c4310bf']);
  });

  it('sends the browser ids, the IP and the user agent as they are', () => {
    expect(buildUserData(order)).toMatchObject({
      fbp: 'fb.1.1.2',
      fbc: 'fb.1.1.3',
      client_ip_address: '1.2.3.4',
      client_user_agent: 'Mozilla',
    });
  });

  it('leaves out what the browser did not send', () => {
    const user = buildUserData({ ...order, customerName: 'Amina', tracking: undefined });
    expect(user).not.toHaveProperty('ln');
    expect(user).not.toHaveProperty('fbp');
    expect(user).not.toHaveProperty('client_ip_address');
  });

  it('builds the Purchase with the id the browser pixel uses', () => {
    const payload = buildPurchasePayload(order, 'TEST123');
    expect(payload.test_event_code).toBe('TEST123');
    expect(payload.data[0]).toMatchObject({
      event_name: 'Purchase',
      event_id: 'purchase_42',
      event_time: 1796378400,
      action_source: 'website',
      event_source_url: 'https://shop.test/checkout',
      custom_data: {
        currency: 'DZD',
        value: 4600,
        content_ids: ['7', '9'],
        num_items: 3,
        contents: [
          { id: '7', quantity: 2, item_price: 2000 },
          { id: '9', quantity: 1, item_price: 600 },
        ],
      },
    });
  });

  it('sets no test event code unless asked', () => {
    expect(buildPurchasePayload(order)).not.toHaveProperty('test_event_code');
  });
});
