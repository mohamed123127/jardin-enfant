import {
  MAX_VARIANT_NUMBER,
  PRODUCT_BARCODE_RANGE,
  productBarcode,
  variantBarcode,
} from './barcode.js';

describe('productBarcode', () => {
  it('gives the same barcode for the same id', () => {
    expect(productBarcode(1)).toBe(101_234_562);
    expect(productBarcode(1)).toBe(productBarcode(1));
  });

  it('always has 9 digits and never starts with 0', () => {
    for (const id of [
      1,
      2,
      9,
      10,
      999,
      123_456,
      899_999_999,
      PRODUCT_BARCODE_RANGE,
    ]) {
      const barcode = productBarcode(id);
      expect(String(barcode)).toMatch(/^[1-9]\d{8}$/);
    }
  });

  it('never repeats over the first 1,000,000 ids', () => {
    const seen = new Set<number>();
    for (let id = 1; id <= 1_000_000; id++) seen.add(productBarcode(id));
    expect(seen.size).toBe(1_000_000);
  });

  it('never repeats at the edge of the range, where the formula wraps', () => {
    const edge = new Set<number>();
    for (
      let id = PRODUCT_BARCODE_RANGE - 5_000;
      id <= PRODUCT_BARCODE_RANGE;
      id++
    ) {
      edge.add(productBarcode(id));
    }
    expect(edge.size).toBe(5_001);
    expect(edge.has(productBarcode(1))).toBe(false);
  });

  it('is not a running number', () => {
    for (let id = 1; id < 1_000; id++) {
      expect(
        Math.abs(productBarcode(id + 1) - productBarcode(id)),
      ).toBeGreaterThan(1);
    }
  });

  it.each([0, -1, 1.5, NaN, PRODUCT_BARCODE_RANGE + 1])(
    'rejects the id %s',
    (id) => {
      expect(() => productBarcode(id)).toThrow(RangeError);
    },
  );
});

describe('variantBarcode', () => {
  const product = 583_920_174;

  it('appends the 3-digit number to the product barcode', () => {
    expect(variantBarcode(product, 1)).toBe(583_920_174_001);
    expect(variantBarcode(product, 42)).toBe(583_920_174_042);
    expect(variantBarcode(product, MAX_VARIANT_NUMBER)).toBe(583_920_174_999);
  });

  it('always has 12 digits', () => {
    expect(String(variantBarcode(100_000_000, 1))).toHaveLength(12);
    expect(String(variantBarcode(999_999_999, 999))).toHaveLength(12);
    expect(Number.isSafeInteger(variantBarcode(999_999_999, 999))).toBe(true);
  });

  it('starts with the product barcode', () => {
    expect(String(variantBarcode(product, 7)).startsWith(String(product))).toBe(
      true,
    );
  });

  it.each([0, -1, 1000, 1.5, NaN])('rejects the variant number %s', (n) => {
    expect(() => variantBarcode(product, n)).toThrow(RangeError);
  });
});
