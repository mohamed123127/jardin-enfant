import { createSizeSchema, updateSizeSchema } from './sizes.schema.js';

const valid = { name: 3, unitName: 'years', order: 5 };

describe('createSizeSchema', () => {
  it('accepts a size in months or years', () => {
    expect(createSizeSchema.safeParse(valid).success).toBe(true);
    expect(
      createSizeSchema.safeParse({ ...valid, unitName: 'months' }).success,
    ).toBe(true);
  });

  it.each([0, -3, 2.5, '3', null])('rejects the name %j', (name) => {
    expect(createSizeSchema.safeParse({ ...valid, name }).success).toBe(false);
  });

  it('defaults maxName to name and accepts a range', () => {
    expect(createSizeSchema.parse(valid).maxName).toBe(3);
    expect(createSizeSchema.parse({ ...valid, name: 1, maxName: 2 }).maxName).toBe(2);
  });

  it.each([2, 0, 1.5])('rejects the maxName %j below name or invalid', (maxName) => {
    expect(createSizeSchema.safeParse({ ...valid, maxName }).success).toBe(false);
  });

  it.each(['days', 'year', '', 3])('rejects the unit %j', (unitName) => {
    expect(createSizeSchema.safeParse({ ...valid, unitName }).success).toBe(
      false,
    );
  });

  it('rejects a decimal order', () => {
    expect(createSizeSchema.safeParse({ ...valid, order: 1.5 }).success).toBe(
      false,
    );
  });

  it.each(['name', 'unitName', 'order'])('requires %s', (field) => {
    expect(
      createSizeSchema.safeParse({ ...valid, [field]: undefined }).success,
    ).toBe(false);
  });
});

describe('updateSizeSchema', () => {
  it('accepts one field and rejects an empty update', () => {
    expect(updateSizeSchema.safeParse({ order: 2 }).success).toBe(true);
    expect(updateSizeSchema.safeParse({}).success).toBe(false);
  });

  it('rejects maxName below name when both are sent', () => {
    expect(updateSizeSchema.safeParse({ name: 3, maxName: 2 }).success).toBe(false);
    expect(updateSizeSchema.safeParse({ name: 2, maxName: 3 }).success).toBe(true);
  });
});
