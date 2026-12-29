import { AGE_BUCKETS } from "@/data/age-buckets";
import { CATEGORIES } from "@/data/categories";
import { COLOR_FAMILIES, type Category as ShopCategory, type ColorFamily, type ProductListItem } from "./types";

export type Unit = "months" | "years";
export type AgeBucket = { id: string; min: number; max: number; unit: Unit };
export type Category = "all" | "girl" | "boy" | "new" | "promo";
export type Sort = "relevance" | "newest" | "priceAsc" | "priceDesc";

export { AGE_BUCKETS, CATEGORIES };

/** The swatch shown for each basic color. */
export const FAMILY_HEX: Record<ColorFamily, string> = {
  black: "#111111", white: "#FFFFFF", gray: "#9CA3AF", red: "#DC2626",
  pink: "#F472B6", orange: "#F97316", yellow: "#FACC15", green: "#16A34A",
  blue: "#2563EB", purple: "#9333EA", brown: "#78481F", beige: "#E8D5B7",
};

const NEW_DAYS = 30;
const toMonths = (value: number, unit: Unit) => (unit === "years" ? value * 12 : value);

export const isNew = (p: ProductListItem, now = Date.now()) =>
  now - new Date(p.createdAt).getTime() < NEW_DAYS * 86_400_000;
export const isPromo = (p: ProductListItem) => p.oldPrice != null && p.oldPrice > p.sellingPrice;

export interface Filters {
  category: Category;
  age: string | null;
  /** Inclusive [min, max] in DA, or null for any price. */
  price: [number, number] | null;
  /** A basic color: shows every product that has a color of this family. */
  color: ColorFamily | null;
  /** A category the admin created: shows the products that joined it. */
  cat: number | null;
  sort: Sort;
}

export const NO_FILTERS: Filters = { category: "all", age: null, price: null, color: null, cat: null, sort: "relevance" };

/** A size fits a bucket when its range overlaps it. */
const fitsAge = (v: { size: number; maxSize: number; unit: Unit }, age: AgeBucket | undefined) => {
  if (!age) return true;
  return (
    toMonths(v.size, v.unit) <= toMonths(age.max, age.unit) &&
    toMonths(v.maxSize, v.unit) >= toMonths(age.min, age.unit)
  );
};

export function applyFilters(products: ProductListItem[], f: Filters, now = Date.now()) {
  const familyOf = new Map(products.flatMap((p) => p.colors ?? []).map((c) => [c.id, c.family]));
  const age = AGE_BUCKETS.find((b) => b.id === f.age);
  const out = products.filter((p) => {
    if (f.category === "girl" && p.gender === "boy") return false;
    if (f.category === "boy" && p.gender === "girl") return false;
    if (f.category === "new" && !isNew(p, now)) return false;
    // Products on promotion live in their own page (/store?c=promo), not in the other lists.
    if ((f.category === "promo") !== isPromo(p)) return false;
    // Colour and size must be in stock together: "red, 3-4 ans" needs a red piece in a 3-4 ans size.
    if ((age || f.color != null) && !p.inStock?.some((v) => fitsAge(v, age) && (f.color == null || familyOf.get(v.colorId) === f.color))) return false;
    if (f.cat != null && !p.categoryIds?.includes(f.cat)) return false;
    if (f.price && (p.sellingPrice < f.price[0] || p.sellingPrice > f.price[1])) return false;
    return true;
  });
  if (f.sort === "priceAsc") out.sort((a, b) => a.sellingPrice - b.sellingPrice);
  else if (f.sort === "priceDesc") out.sort((a, b) => b.sellingPrice - a.sellingPrice);
  else if (f.sort === "newest") out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return out;
}

/** Cheapest and dearest product, rounded out to the slider step. */
export const PRICE_STEP = 100;
export function priceBounds(products: ProductListItem[]): [number, number] {
  if (products.length === 0) return [0, 0];
  const prices = products.map((p) => p.sellingPrice);
  return [
    Math.floor(Math.min(...prices) / PRICE_STEP) * PRICE_STEP,
    Math.ceil(Math.max(...prices) / PRICE_STEP) * PRICE_STEP,
  ];
}

/** Basic colors offered by the filter: those with at least one piece left somewhere, in the fixed order. */
export const uniqueColors = (products: ProductListItem[]): ColorFamily[] => {
  const left = new Set(
    products.flatMap((p) => {
      const inStock = new Set(p.inStock?.map((v) => v.colorId));
      return (p.colors ?? []).filter((c) => inStock.has(c.id)).map((c) => c.family);
    }),
  );
  return COLOR_FAMILIES.filter((f) => left.has(f));
};

export const parseCategory = (v: string | null): Category =>
  CATEGORIES.includes(v as Category) ? (v as Category) : "all";
export const parseAge = (v: string | null) => (AGE_BUCKETS.some((b) => b.id === v) ? v : null);

/** Categories offered by the filter: those with at least one product, in the admin's order. */
export const usedCategories = (products: ProductListItem[], all: ShopCategory[]) => {
  const used = new Set(products.flatMap((p) => p.categoryIds ?? []));
  return all.filter((c) => used.has(c.id));
};
/** Names the landing page cards use: the ids differ between the test and the live shop, the names do not. */
const CAT_KEYS: Record<string, RegExp> = {
  robe: /^\s*robes?\s*$/i,
  set3: /ensembles?\s*3/i,
  set4: /ensembles?\s*4/i,
};
export const parseCat = (v: string | null, all: ShopCategory[]) => {
  const id = Number(v);
  if (all.some((c) => c.id === id)) return id;
  const key = v ? CAT_KEYS[v] : undefined;
  return key ? (all.find((c) => key.test(c.nameFr))?.id ?? null) : null;
};
