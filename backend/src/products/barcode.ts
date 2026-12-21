/**
 * Product barcode: 9 digits, never starting with 0, derived from the product id.
 *
 *   barcode = MIN + ((id * A + B) mod RANGE)
 *
 * A has no factor in common with RANGE (it is odd, not a multiple of 3 or 5),
 * so the map id -> barcode is one-to-one for every id from 1 to RANGE.
 * Two products can never get the same barcode, and there is nothing to retry.
 */
export const PRODUCT_BARCODE_MIN = 100_000_000;
export const PRODUCT_BARCODE_RANGE = 900_000_000;
const A = 777_777_773n;
const B = 123_456_789n;

/** A variant number is 3 digits, so one product holds at most 999 variants. */
export const MAX_VARIANT_NUMBER = 999;

export function productBarcode(productId: number): number {
  if (
    !Number.isInteger(productId) ||
    productId < 1 ||
    productId > PRODUCT_BARCODE_RANGE
  ) {
    throw new RangeError(
      `Product id must be an integer from 1 to ${PRODUCT_BARCODE_RANGE}`,
    );
  }
  const offset = (BigInt(productId) * A + B) % BigInt(PRODUCT_BARCODE_RANGE);
  return PRODUCT_BARCODE_MIN + Number(offset);
}

/** Variant barcode: 12 digits, the product barcode followed by a 3-digit number. */
export function variantBarcode(
  productBarcodeValue: number,
  variantNumber: number,
): number {
  if (
    !Number.isInteger(variantNumber) ||
    variantNumber < 1 ||
    variantNumber > MAX_VARIANT_NUMBER
  ) {
    throw new RangeError(
      `Variant number must be an integer from 1 to ${MAX_VARIANT_NUMBER}`,
    );
  }
  return productBarcodeValue * 1000 + variantNumber;
}
