/** Coupon (DA) unlocked by an order of `pieces` pieces: 400, 700, 1000, then 200 more per extra piece. */
export function couponFor(pieces: number): number {
  if (pieces < 1) return 0;
  if (pieces <= 3) return [400, 700, 1000][pieces - 1];
  return 1000 + (pieces - 3) * 200;
}

/** The pieces that count toward a coupon: those that are not on promo. */
export const fullPricePieces = (lines: readonly { price: number; oldPrice: number | null; quantity: number }[]) =>
  lines
    .filter((line) => !(line.oldPrice != null && line.oldPrice > line.price))
    .reduce((n, line) => n + line.quantity, 0);
