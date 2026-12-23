import { deliveryFeeFor, FREE_DELIVERY_FROM } from './delivery-fee.js';

describe('delivery fee', () => {
  const wilaya = { homeFee: 600, deskFee: 400 };
  const under = FREE_DELIVERY_FROM - 1;

  it('charges the normal fee under the free delivery line', () => {
    expect(deliveryFeeFor(under, 'home', wilaya)).toBe(600);
    expect(deliveryFeeFor(under, 'desk', wilaya)).toBe(400);
  });

  it('makes delivery free at the line and above it, at home or at the stop desk', () => {
    for (const mode of ['home', 'desk'] as const) {
      expect(deliveryFeeFor(FREE_DELIVERY_FROM, mode, wilaya)).toBe(0);
      expect(deliveryFeeFor(FREE_DELIVERY_FROM + 1, mode, wilaya)).toBe(0);
    }
    expect(deliveryFeeFor(FREE_DELIVERY_FROM, 'home', { homeFee: 700, deskFee: 0 })).toBe(0);
    expect(deliveryFeeFor(under, 'home', { homeFee: 700, deskFee: 0 })).toBe(700);
  });
});
