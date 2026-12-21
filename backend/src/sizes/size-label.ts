export interface SizeLike {
  name: number;
  maxName: number;
  unitName: 'months' | 'years';
}

/** "3 years" for a single age, "1-2 years" for a range. The one place a size label is built. */
export function sizeLabel({ name, maxName, unitName }: SizeLike): string {
  return `${name === maxName ? name : `${name}-${maxName}`} ${unitName}`;
}
