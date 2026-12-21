import { deliveryFeeFor, FREE_DELIVERY_FROM } from './delivery-fee.js';

describe('delivery fee', () => {
  const wilaya = { homeFee: 600, deskFee: 400 };
  const under = FREE_DELIVERY_FROM - 1;

  it('charges the normal fee under the free delivery line', () => {
    expect(deliveryFeeFor(under, 'home', wilaya)).toBe(600);
    expect(deliveryFeeFor(under, 'desk', wilaya)).toBe(400);
  });

  it('makes the stop desk free at the line and above it', () => {
    expect(deliveryFeeFor(FREE_DELIVERY_FROM, 'desk', wilaya)).toBe(0);
    expect(deliveryFeeFor(FREE_DELIVERY_FROM + 1, 'desk', wilaya)).toBe(0);
  });

  it('charges home delivery only the difference with the stop desk', () => {
    expect(deliveryFeeFor(FREE_DELIVERY_FROM, 'home', wilaya)).toBe(200);
    expect(deliveryFeeFor(FREE_DELIVERY_FROM, 'home', { homeFee: 400, deskFee: 500 })).toBe(0);
  });

  it('charges half the home fee where there is no stop desk price', () => {
    expect(deliveryFeeFor(FREE_DELIVERY_FROM, 'home', { homeFee: 700, deskFee: 0 })).toBe(350);
    expect(deliveryFeeFor(under, 'home', { homeFee: 700, deskFee: 0 })).toBe(700);
  });
});
