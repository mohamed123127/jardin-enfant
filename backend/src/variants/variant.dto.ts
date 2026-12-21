import type { Color, Size, Variant } from '../generated/prisma/client.js';

export type VariantRow = Variant & { size: Size; color: Color };

/** Barcodes are stored as BigInt (12 digits). JSON cannot carry BigInt, so send a number: it is exact up to 16 digits. */
export function toVariantDto(variant: VariantRow) {
  return {
    id: variant.id,
    productId: variant.productId,
    barcode: Number(variant.barcode),
    stock: variant.stock,
    size: variant.size,
    color: variant.color,
  };
}
