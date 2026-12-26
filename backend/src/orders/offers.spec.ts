import { describe, expect, it } from 'vitest';
import { applyOffers, discountPerPiece, type ActiveOffer, type OfferLine } from './offers.js';

const line = (variantId: number, productId: number, unitPrice: number, quantity = 1, oldPrice: number | null = null): OfferLine => ({
  variantId,
  productId,
  unitPrice,
  oldPrice,
  quantity,
});
const offer = (id: number, productId: number, linkedProductId: number, discountType: ActiveOffer['discountType'], discountValue: number | null): ActiveOffer => ({
  id,
  productId,
  linkedProductId,
  discountType,
  discountValue,
});

describe('discountPerPiece', () => {
  it('floors a percent and caps an amount at the price', () => {
    expect(discountPerPiece(999, { discountType: 'percent', discountValue: 10 })).toBe(99);
    expect(discountPerPiece(300, { discountType: 'amount', discountValue: 500 })).toBe(300);
    expect(discountPerPiece(300, { discountType: null, discountValue: null })).toBe(0);
  });
});

describe('applyOffers', () => {
  it('discounts the linked product when the carrier is in the cart', () => {
    const rows = applyOffers([line(1, 10, 5000), line(2, 20, 3000)], [offer(1, 10, 20, 'percent', 10)]);
    expect(rows).toEqual([line(1, 10, 5000), line(2, 20, 2700, 1, 3000)]);
  });

  it('does nothing without the carrier, without a discount, or on a promo piece', () => {
    expect(applyOffers([line(2, 20, 3000)], [offer(1, 10, 20, 'amount', 500)])).toEqual([line(2, 20, 3000)]);
    expect(applyOffers([line(1, 10, 5000), line(2, 20, 3000)], [offer(1, 10, 20, null, null)])).toEqual([
      line(1, 10, 5000),
      line(2, 20, 3000),
    ]);
    const promo = line(2, 20, 2500, 1, 3000);
    expect(applyOffers([line(1, 10, 5000), promo], [offer(1, 10, 20, 'amount', 500)])).toEqual([line(1, 10, 5000), promo]);
  });

  it('pairs one for one: 2 linked pieces and 1 carrier discount a single piece', () => {
    const rows = applyOffers([line(1, 10, 5000), line(2, 20, 3000, 2)], [offer(1, 10, 20, 'amount', 500)]);
    expect(rows).toEqual([line(1, 10, 5000), line(2, 20, 2500, 1, 3000), line(2, 20, 3000, 1)]);
  });

  it('spreads the discounted pieces over the variants of the linked product', () => {
    const rows = applyOffers(
      [line(1, 10, 5000, 2), line(2, 20, 3000, 1), line(3, 20, 3000, 2)],
      [offer(1, 10, 20, 'amount', 1000)],
    );
    expect(rows.filter((r) => r.productId === 20)).toEqual([
      line(2, 20, 2000, 1, 3000),
      line(3, 20, 2000, 1, 3000),
      line(3, 20, 3000, 1),
    ]);
  });

  it('keeps the best discount when two carriers offer the same product', () => {
    const rows = applyOffers(
      [line(1, 10, 5000), line(2, 11, 4000), line(3, 20, 3000)],
      [offer(1, 10, 20, 'percent', 10), offer(2, 11, 20, 'percent', 30)],
    );
    expect(rows.find((r) => r.productId === 20)).toEqual(line(3, 20, 2100, 1, 3000));
  });

  it('uses a piece in one pair only, even with offers both ways', () => {
    const rows = applyOffers(
      [line(1, 10, 5000), line(2, 20, 3000)],
      [offer(1, 10, 20, 'percent', 10), offer(2, 20, 10, 'percent', 10)],
    );
    // The bigger discount wins: 10% of 5000 beats 10% of 3000. One pair, one discounted piece.
    expect(rows).toEqual([line(1, 10, 4500, 1, 5000), line(2, 20, 3000)]);
  });
});
