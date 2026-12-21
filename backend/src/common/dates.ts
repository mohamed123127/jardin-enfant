import { z } from 'zod';

/** Algeria has one timezone all year (UTC+1). Days in reports follow it. */
export const TIME_ZONE = 'Africa/Algiers';

/** "2026-11-30": a real calendar day. */
export const daySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD')
  .refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
  }, 'Not a real date');

export const dayRangeQuerySchema = z
  .object({ from: daySchema.optional(), to: daySchema.optional() })
  .refine((value) => !value.from || !value.to || value.from <= value.to, {
    message: '"from" must not be after "to"',
    path: ['from'],
  });

export type DayRangeQuery = z.infer<typeof dayRangeQuerySchema>;

/** Today in Algeria as YYYY-MM-DD. */
export function today(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(now);
}

export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
