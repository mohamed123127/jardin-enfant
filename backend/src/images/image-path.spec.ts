import { isImagePathOf, newImagePath } from './image-path.js';

describe('newImagePath', () => {
  it('puts the file in the product folder', () => {
    expect(newImagePath(12)).toMatch(/^products\/12\/[0-9a-f-]{36}$/);
  });

  it('is different every time', () => {
    expect(newImagePath(1)).not.toBe(newImagePath(1));
  });

  it('is accepted for its own product only', () => {
    const path = newImagePath(12);
    expect(isImagePathOf(12, path)).toBe(true);
    expect(isImagePathOf(1, path)).toBe(false);
    expect(isImagePathOf(120, path)).toBe(false);
  });
});

describe('isImagePathOf', () => {
  const id = '123e4567-e89b-12d3-a456-426614174000';

  it('accepts a path in the product folder', () => {
    expect(isImagePathOf(5, `products/5/${id}`)).toBe(true);
  });

  it.each([
    `products/6/${id}`,
    `products/5/${id}.jpg`,
    `products/5/../6/${id}`,
    `other/5/${id}`,
    `products/5/short`,
    `products/5/`,
    `/products/5/${id}`,
    `products/5/${id}/more`,
    '',
  ])('rejects %j', (path) => {
    expect(isImagePathOf(5, path)).toBe(false);
  });
});
