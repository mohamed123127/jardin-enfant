import { sizeLabel } from './size-label.js';

describe('sizeLabel', () => {
  it('is one number for a single age', () => {
    expect(sizeLabel({ name: 3, maxName: 3, unitName: 'years' })).toBe('3 years');
  });

  it('joins a range with a hyphen', () => {
    expect(sizeLabel({ name: 1, maxName: 2, unitName: 'years' })).toBe('1-2 years');
    expect(sizeLabel({ name: 6, maxName: 9, unitName: 'months' })).toBe('6-9 months');
  });
});
