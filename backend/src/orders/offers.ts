/** A cart line, per variant. */
export interface OfferLine {
  variantId: number;
  productId: number;
  unitPrice: number;
  oldPrice: number | null;
  quantity: number;
}

/** An offer of a product (the carrier) that discounts another product (the linked one). */
export interface ActiveOffer {
  id: number;
  productId: number;
  linkedProductId: number;
  discountType: 'percent' | 'amount' | null;
  discountValue: number | null;
}

const isPromo = (line: Pick<OfferLine, 'unitPrice' | 'oldPrice'>) =>
  line.oldPrice != null && line.oldPrice > line.unitPrice;

/** What one piece of the linked product loses, in whole DA. Never more than its price. */
export function discountPerPiece(price: number, offer: Pick<ActiveOffer, 'discountType' | 'discountValue'>): number {
  if (offer.discountType == null || offer.discountValue == null) return 0;
  const raw =
    offer.discountType === 'percent' ? Math.floor((price * offer.discountValue) / 100) : offer.discountValue;
  return Math.max(0, Math.min(raw, price));
}

/**
 * Applies the offer discounts to a cart. A piece of the linked product is
 * discounted when a piece of the carrier is in the cart too, one for one: every
 * piece is in at most one pair. A product on promo is never discounted. When
 * several offers could discount the same piece, the biggest discount wins. A
 * discounted piece is a row of its own, priced down, with its full price kept in
 * `oldPrice` like a promo piece.
 */
export function applyOffers<L extends OfferLine>(lines: readonly L[], offers: readonly ActiveOffer[]): L[] {
  const available = new Map<number, number>();
  const priceOf = new Map<number, number>();
  const promo = new Set<number>();
  for (const line of lines) {
    available.set(line.productId, (available.get(line.productId) ?? 0) + line.quantity);
    priceOf.set(line.productId, line.unitPrice);
    if (isPromo(line)) promo.add(line.productId);
  }

  const candidates = offers
    .filter(
      (o) =>
        o.productId !== o.linkedProductId &&
        available.has(o.productId) &&
        available.has(o.linkedProductId) &&
        !promo.has(o.linkedProductId),
    )
    .map((o) => ({ offer: o, perPiece: discountPerPiece(priceOf.get(o.linkedProductId)!, o) }))
    .filter((c) => c.perPiece > 0)
    .sort((a, b) => b.perPiece - a.perPiece || a.offer.id - b.offer.id);

  const discounted = new Map<number, { pieces: number; perPiece: number }[]>();
  for (const { offer, perPiece } of candidates) {
    const pieces = Math.min(available.get(offer.linkedProductId)!, available.get(offer.productId)!);
    if (pieces <= 0) continue;
    available.set(offer.linkedProductId, available.get(offer.linkedProductId)! - pieces);
    available.set(offer.productId, available.get(offer.productId)! - pieces);
    const list = discounted.get(offer.linkedProductId) ?? [];
    list.push({ pieces, perPiece });
    discounted.set(offer.linkedProductId, list);
  }

  return lines.flatMap((line) => {
    const queue = discounted.get(line.productId);
    if (!queue) return [line];
    const rows: L[] = [];
    let left = line.quantity;
    while (left > 0 && queue.length > 0) {
      const slot = queue[0];
      const pieces = Math.min(left, slot.pieces);
      rows.push({ ...line, quantity: pieces, unitPrice: line.unitPrice - slot.perPiece, oldPrice: line.unitPrice });
      left -= pieces;
      slot.pieces -= pieces;
      if (slot.pieces === 0) queue.shift();
    }
    if (left > 0) rows.push({ ...line, quantity: left });
    return rows;
  });
}
