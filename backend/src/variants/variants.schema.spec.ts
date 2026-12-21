import { createVariantSchema, updateVariantSchema } from './variants.schema.js';

describe('createVariantSchema', () => {
  const valid = { sizeId: 1, colorId: 2, stock: 10 };

  it('accepts a variant, with a stock of 0', () => {
    expect(createVariantSchema.safeParse(valid).success).toBe(true);
    expect(createVariantSchema.safeParse({ ...valid, stock: 0 }).success).toBe(
      true,
    );
  });

  it.each(['sizeId', 'colorId', 'stock'])('requires %s', (field) => {
    expect(
      createVariantSchema.safeParse({ ...valid, [field]: undefined }).success,
    ).toBe(false);
  });

  it.each([-1, 1.5, '3', null])('rejects the stock %j', (stock) => {
    expect(createVariantSchema.safeParse({ ...valid, stock }).success).toBe(
      false,
    );
  });

  it.each([0, -1, 1.5])('rejects the id %s', (id) => {
    expect(
      createVariantSchema.safeParse({ ...valid, sizeId: id }).success,
    ).toBe(false);
    expect(
      createVariantSchema.safeParse({ ...valid, colorId: id }).success,
    ).toBe(false);
  });

  it('rejects a barcode sent by the client', () => {
    expect(
      createVariantSchema.safeParse({ ...valid, barcode: 123_456_789_001 })
        .success,
    ).toBe(false);
  });
});

describe('updateVariantSchema', () => {
  it('accepts stock only', () => {
    expect(updateVariantSchema.safeParse({ stock: 4 }).success).toBe(true);
    expect(updateVariantSchema.safeParse({ stock: 0 }).success).toBe(true);
  });

  it.each([
    { sizeId: 2 },
    { colorId: 2 },
    { barcode: 1 },
    { stock: 4, sizeId: 2 },
    { stock: 4, colorId: 1 },
  ])('rejects %o', (body) => {
    expect(updateVariantSchema.safeParse(body).success).toBe(false);
  });

  it('rejects an empty body and a bad stock', () => {
    expect(updateVariantSchema.safeParse({}).success).toBe(false);
    expect(updateVariantSchema.safeParse({ stock: -1 }).success).toBe(false);
    expect(updateVariantSchema.safeParse({ stock: 1.5 }).success).toBe(false);
  });
});
