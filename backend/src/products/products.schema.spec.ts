import { createProductSchema, updateProductSchema } from './products.schema.js';

const valid = {
  name: 'T-shirt',
  description: 'Soft cotton',
  purchasePrice: 800,
  sellingPrice: 1500,
  gender: 'boy',
};

describe('createProductSchema', () => {
  it('accepts a product and leaves oldPrice and isVisible optional', () => {
    expect(createProductSchema.parse(valid)).toEqual(valid);
    expect(
      createProductSchema.safeParse({
        ...valid,
        oldPrice: 2000,
        isVisible: false,
      }).success,
    ).toBe(true);
  });

  it.each(['name', 'purchasePrice', 'sellingPrice', 'gender'])(
    'requires %s',
    (field) => {
      expect(
        createProductSchema.safeParse({ ...valid, [field]: undefined }).success,
      ).toBe(false);
    },
  );

  it.each([-1, 10.5, '100', null])('rejects the price %j', (price) => {
    expect(
      createProductSchema.safeParse({ ...valid, purchasePrice: price }).success,
    ).toBe(false);
    expect(
      createProductSchema.safeParse({ ...valid, sellingPrice: price }).success,
    ).toBe(false);
  });

  it('rejects a bad oldPrice', () => {
    expect(
      createProductSchema.safeParse({ ...valid, oldPrice: -5 }).success,
    ).toBe(false);
    expect(
      createProductSchema.safeParse({ ...valid, oldPrice: 10.5 }).success,
    ).toBe(false);
  });

  it('requires oldPrice to be higher than sellingPrice', () => {
    expect(
      createProductSchema.safeParse({ ...valid, oldPrice: 1500 }).success,
    ).toBe(false);
    expect(
      createProductSchema.safeParse({ ...valid, oldPrice: 1000 }).success,
    ).toBe(false);
    expect(
      createProductSchema.safeParse({ ...valid, oldPrice: 1501 }).success,
    ).toBe(true);
    expect(
      createProductSchema.safeParse({ ...valid, oldPrice: null }).success,
    ).toBe(true);
  });

  it.each(['man', 'Boy', '', 1])('rejects the gender %j', (gender) => {
    expect(createProductSchema.safeParse({ ...valid, gender }).success).toBe(
      false,
    );
  });

  it('rejects blank names', () => {
    expect(
      createProductSchema.safeParse({ ...valid, name: '  ' }).success,
    ).toBe(false);
  });

  it('accepts a missing or blank description', () => {
    const { description: _description, ...without } = valid;
    expect(createProductSchema.safeParse(without).success).toBe(true);
    expect(
      createProductSchema.safeParse({ ...valid, description: '  ' }),
    ).toMatchObject({ success: true, data: { description: '' } });
  });

  it('rejects a size listed twice and lengths out of range', () => {
    const measures = (list: object[]) =>
      createProductSchema.safeParse({ ...valid, measurements: list }).success;
    expect(measures([{ sizeId: 1, shirtLength: 40 }, { sizeId: 2, pantsLength: null }])).toBe(true);
    expect(measures([{ sizeId: 1 }, { sizeId: 1 }])).toBe(false);
    expect(measures([{ sizeId: 1, shirtLength: 0 }])).toBe(false);
    expect(measures([{ sizeId: 1, shirtLength: 12.5 }])).toBe(true);
    expect(measures([{ sizeId: 1, shirtLength: 12.55 }])).toBe(false);
    expect(measures([{ sizeId: 1, collar: 3 }])).toBe(false);
  });

  it('rejects fields the client must not set', () => {
    expect(
      createProductSchema.safeParse({ ...valid, barcode: 123_456_789 }).success,
    ).toBe(false);
    expect(createProductSchema.safeParse({ ...valid, id: 5 }).success).toBe(
      false,
    );
    expect(
      createProductSchema.safeParse({ ...valid, lastVariantNumber: 3 }).success,
    ).toBe(false);
  });
});

describe('updateProductSchema', () => {
  it('accepts one field', () => {
    expect(updateProductSchema.safeParse({ isVisible: false }).success).toBe(
      true,
    );
    expect(updateProductSchema.safeParse({ oldPrice: null }).success).toBe(
      true,
    );
  });

  it('rejects an empty update', () => {
    expect(updateProductSchema.safeParse({}).success).toBe(false);
  });

  it('rejects the barcode', () => {
    expect(
      updateProductSchema.safeParse({ barcode: 123_456_789 }).success,
    ).toBe(false);
  });
});
