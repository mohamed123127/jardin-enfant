import { createColorSchema, updateColorSchema } from './colors.schema.js';

const valid = { nameAr: 'أحمر', nameFr: 'Rouge', hex: '#ff0000', family: 'red' };

describe('createColorSchema', () => {
  it('accepts a color and upper-cases the hex', () => {
    expect(createColorSchema.parse(valid)).toEqual({
      ...valid,
      hex: '#FF0000',
    });
  });

  it('trims names', () => {
    expect(
      createColorSchema.parse({ ...valid, nameFr: '  Rouge ' }).nameFr,
    ).toBe('Rouge');
  });

  it.each([
    'ff0000',
    '#ff00',
    '#ff00000',
    '#gg0000',
    '#ff 000',
    'red',
    '',
    '#FFF',
  ])('rejects the hex %j', (hex) => {
    expect(createColorSchema.safeParse({ ...valid, hex }).success).toBe(false);
  });

  it.each(['nameAr', 'nameFr', 'hex'])('requires %s', (field) => {
    expect(
      createColorSchema.safeParse({ ...valid, [field]: undefined }).success,
    ).toBe(false);
  });

  it('rejects empty or blank names', () => {
    expect(createColorSchema.safeParse({ ...valid, nameAr: '' }).success).toBe(
      false,
    );
    expect(
      createColorSchema.safeParse({ ...valid, nameFr: '   ' }).success,
    ).toBe(false);
  });
});

describe('updateColorSchema', () => {
  it('accepts one field', () => {
    expect(updateColorSchema.parse({ hex: '#00ff00' })).toEqual({
      hex: '#00FF00',
    });
  });

  it('rejects an empty update', () => {
    expect(updateColorSchema.safeParse({}).success).toBe(false);
  });

  it('still checks the hex', () => {
    expect(updateColorSchema.safeParse({ hex: 'nope' }).success).toBe(false);
  });
});
