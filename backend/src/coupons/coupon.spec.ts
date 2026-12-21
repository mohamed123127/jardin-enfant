import {
  couponStatus,
  couponValueFor,
  fullPricePieces,
  newCouponCode,
  oneYearAfter,
  type CouponState,
} from './coupon.js';

describe('coupon value', () => {
  it('goes by pieces: 400, 700, 1000, then 200 per extra piece', () => {
    expect([0, 1, 2, 3, 4, 6].map(couponValueFor)).toEqual([0, 400, 700, 1000, 1200, 1600]);
  });

  it('leaves out the pieces that were on promo', () => {
    expect(
      fullPricePieces([
        { unitPrice: 2000, oldPrice: null, quantity: 2 },
        { unitPrice: 1500, oldPrice: 2000, quantity: 5 },
        // An old price that is not higher is no promo.
        { unitPrice: 2000, oldPrice: 2000, quantity: 1 },
      ]),
    ).toBe(3);
  });
});

describe('coupon code', () => {
  it('is 6 letters and digits without look-alikes', () => {
    for (let i = 0; i < 200; i++) expect(newCouponCode()).toMatch(/^[2-9A-HJ-NP-Z]{6}$/);
  });
});

describe('coupon status', () => {
  const now = new Date('2026-12-10T12:00:00Z');
  const active: CouponState = {
    disabledAt: null,
    redeemedOrderId: null,
    activatedAt: new Date('2026-12-01T00:00:00Z'),
    expiresAt: new Date('2027-12-01T00:00:00Z'),
  };

  it('ranks disabled, used, waiting, expired, active', () => {
    const past = new Date('2026-12-01T00:00:00Z');
    expect(couponStatus(active, now)).toBe('active');
    expect(couponStatus({ ...active, expiresAt: past }, now)).toBe('expired');
    expect(couponStatus({ ...active, expiresAt: past, activatedAt: null }, now)).toBe('waiting');
    expect(couponStatus({ ...active, activatedAt: null, redeemedOrderId: 3 }, now)).toBe('used');
    expect(couponStatus({ ...active, redeemedOrderId: 3, disabledAt: past }, now)).toBe('disabled');
  });

  it('expires exactly one year after the start', () => {
    expect(oneYearAfter(now).toISOString()).toBe('2027-12-10T12:00:00.000Z');
  });
});
