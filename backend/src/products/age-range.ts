export interface AgeSize {
  name: number;
  maxName: number;
  unitName: 'months' | 'years';
}

export interface AgeRange {
  min: number;
  max: number;
  unit: 'months' | 'years';
}

/**
 * The age range of a product, from the sizes of its variants.
 * A product's sizes all share one unit (the variants endpoint enforces it),
 * so the range is { min, max, unit }, such as 3 to 10 years.
 * min is the smallest name and max the largest maxName (a size may span ages).
 */
export function ageRange(sizes: readonly AgeSize[]): AgeRange | null {
  const first = sizes[0];
  if (!first) return null;
  let min = first.name;
  let max = first.maxName;
  for (const size of sizes) {
    if (size.unitName !== first.unitName) {
      throw new Error('A product cannot mix sizes in months and in years');
    }
    min = Math.min(min, size.name);
    max = Math.max(max, size.maxName);
  }
  return { min, max, unit: first.unitName };
}
