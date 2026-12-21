import type { AgeBucket } from "@/lib/shop";

/** Age buckets of the size guide (landing) and the size filter (boutique). */
export const AGE_BUCKETS: AgeBucket[] = [
  { id: "1-2a", min: 1, max: 2, unit: "years" },
  { id: "2-3a", min: 2, max: 3, unit: "years" },
  { id: "3-4a", min: 3, max: 4, unit: "years" },
  { id: "4-5a", min: 4, max: 5, unit: "years" },
  { id: "5-6a", min: 5, max: 6, unit: "years" },
];
