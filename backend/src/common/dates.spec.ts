import { addDays, dayRangeQuerySchema, daySchema, today } from './dates.js';

describe('dates', () => {
  it('accepts real days only', () => {
    expect(daySchema.safeParse('2026-02-28').success).toBe(true);
    expect(daySchema.safeParse('2026-02-30').success).toBe(false);
    expect(daySchema.safeParse('30/11/2026').success).toBe(false);
  });

  it('refuses a range that goes backwards', () => {
    expect(
      dayRangeQuerySchema.safeParse({ from: '2026-02-02', to: '2026-02-01' })
        .success,
    ).toBe(false);
    expect(
      dayRangeQuerySchema.safeParse({ from: '2026-02-01' }).success,
    ).toBe(true);
  });

  it('adds days across a month end', () => {
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('gives the Algerian day, not the UTC day', () => {
    // 23:30 UTC on the 1st is already 00:30 on the 2nd in Algeria.
    expect(today(new Date('2026-06-01T23:30:00Z'))).toBe('2026-06-02');
  });
});
