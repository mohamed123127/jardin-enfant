import type { AgeRange, Size } from './types';

export const formatPrice = (value: number) =>
  `${new Intl.NumberFormat('fr-DZ', { useGrouping: true }).format(value)} DA`;

/** "3 yrs" for a single age, "1-2 yrs" for a range. The one place a size label is built. */
export const sizeLabel = (size: Pick<Size, 'name' | 'maxName' | 'unitName'>) => {
  const unit = size.unitName === 'months' ? 'mo' : size.maxName > 1 ? 'yrs' : 'yr';
  return `${size.name === size.maxName ? size.name : `${size.name}-${size.maxName}`} ${unit}`;
};

/** Reads the Age field: "3", "1-2" or "1 - 2". Returns the range or a clear error. */
export function parseAgeInput(
  text: string,
): { name: number; maxName: number } | { error: string } {
  const m = /^\s*(\d+)\s*(?:-\s*(\d+)\s*)?$/.exec(text);
  if (!m) return { error: 'Enter an age such as 3, or a range such as 1-2.' };
  const name = Number(m[1]);
  const maxName = m[2] === undefined ? name : Number(m[2]);
  if (name < 1) return { error: 'The age must be at least 1.' };
  if (maxName < name) return { error: `The top of the range (${maxName}) cannot be below the start (${name}).` };
  return { name, maxName };
}

export const ageRangeLabel = (range: AgeRange | null) => {
  if (!range) return '—';
  const unit = range.unit === 'months' ? 'mo' : 'yrs';
  return range.min === range.max
    ? `${range.min} ${unit}`
    : `${range.min}–${range.max} ${unit}`;
};

/** A readable 9-digit product / 12-digit variant barcode, grouped by 3. */
export const barcodeLabel = (barcode: number) =>
  String(barcode).replace(/(\d{3})(?=\d)/g, '$1 ');

export const formatDate = (iso: string) =>
  new Intl.DateTimeFormat('fr-DZ', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(iso));

export const formatDateTime = (iso: string) =>
  new Intl.DateTimeFormat('fr-DZ', {
    day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
  }).format(new Date(iso));

/** Today (or a day offset) in Algeria as YYYY-MM-DD, the format the backend uses. */
export function isoDay(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Algiers' }).format(d);
}

export const phoneLabel = (phone: string) => phone.replace(/(\d{4})(\d{2})(\d{2})(\d{2})/, '$1 $2 $3 $4');
