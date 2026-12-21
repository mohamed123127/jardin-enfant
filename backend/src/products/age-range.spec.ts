import { ageRange } from './age-range.js';

const size = (name: number, unitName: 'months' | 'years', maxName = name) => ({
  name,
  maxName,
  unitName,
});

describe('ageRange', () => {
  it('is null when there are no sizes', () => {
    expect(ageRange([])).toBeNull();
  });

  it('is one value for a single size', () => {
    expect(ageRange([size(3, 'years')])).toEqual({ min: 3, max: 3, unit: 'years' });
  });

  it('takes the smallest and the largest size, in any order', () => {
    const sizes = [4, 10, 3, 7].map((n) => size(n, 'years'));
    expect(ageRange(sizes)).toEqual({ min: 3, max: 10, unit: 'years' });
  });

  it('takes the smallest name and the largest maxName of ranges', () => {
    const sizes = [size(1, 'years', 2), size(3, 'years', 4), size(2, 'years', 5)];
    expect(ageRange(sizes)).toEqual({ min: 1, max: 5, unit: 'years' });
  });

  it('works in months', () => {
    const sizes = [3, 6, 12].map((n) => size(n, 'months'));
    expect(ageRange(sizes)).toEqual({ min: 3, max: 12, unit: 'months' });
  });

  it('counts a size shared by several variants once', () => {
    const sizes = [5, 5, 5].map((n) => size(n, 'years'));
    expect(ageRange(sizes)).toEqual({ min: 5, max: 5, unit: 'years' });
  });

  it('refuses to mix months and years', () => {
    expect(() => ageRange([size(6, 'months'), size(2, 'years')])).toThrow();
  });
});
