import { createImageSchema, updateImageSchema } from './images.schema.js';

describe('createImageSchema', () => {
  it('needs a path and defaults isMain to false', () => {
    expect(createImageSchema.parse({ path: 'products/1/a' })).toEqual({
      path: 'products/1/a',
      isMain: false,
    });
  });

  it('accepts a color, no color, and isMain', () => {
    expect(
      createImageSchema.safeParse({ path: 'p', colorId: 3, isMain: true })
        .success,
    ).toBe(true);
    expect(
      createImageSchema.safeParse({ path: 'p', colorId: null }).success,
    ).toBe(true);
  });

  it.each([
    {},
    { path: '' },
    { path: 'p', colorId: 0 },
    { path: 'p', colorId: 1.5 },
    { path: 'p', isMain: 'yes' },
  ])('rejects %o', (body) => {
    expect(createImageSchema.safeParse(body).success).toBe(false);
  });

  it('rejects unknown fields', () => {
    expect(
      createImageSchema.safeParse({ path: 'p', productId: 2 }).success,
    ).toBe(false);
  });
});

describe('updateImageSchema', () => {
  it('accepts a color, a cleared color, or isMain', () => {
    expect(updateImageSchema.safeParse({ colorId: 2 }).success).toBe(true);
    expect(updateImageSchema.safeParse({ colorId: null }).success).toBe(true);
    expect(updateImageSchema.safeParse({ isMain: false }).success).toBe(true);
  });

  it('rejects an empty update and the path', () => {
    expect(updateImageSchema.safeParse({}).success).toBe(false);
    expect(updateImageSchema.safeParse({ path: 'products/1/b' }).success).toBe(
      false,
    );
    expect(updateImageSchema.safeParse({ productId: 2 }).success).toBe(false);
  });
});
