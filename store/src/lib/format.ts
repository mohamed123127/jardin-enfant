import type { Size } from "./types";
import type { Lang } from "./i18n";

export const formatPrice = (value: number) =>
  new Intl.NumberFormat("fr-DZ", { useGrouping: false }).format(value);

export const discountPercent = (price: number, oldPrice: number | null) =>
  oldPrice && oldPrice > price
    ? Math.round(((oldPrice - price) / oldPrice) * 100)
    : 0;

/** "3 ans" for a single age, "1-2 ans" for a range. The one place a size label is built. */
export function sizeLabel(size: Pick<Size, "name" | "maxName" | "unitName">, lang: Lang) {
  const top = size.maxName;
  const amount = size.name === top ? `${size.name}` : `${size.name}-${top}`;
  if (lang === "ar") {
    const unit =
      size.unitName === "months" ? "أشهر" : top === 1 ? "سنة" : top <= 10 ? "سنوات" : "سنة";
    return `${amount} ${unit}`;
  }
  const unit = size.unitName === "months" ? "mois" : top > 1 ? "ans" : "an";
  return `${amount} ${unit}`;
}

/** "3 900" with a thin non-breaking space, as in the design. */
export const formatPriceSpaced = (value: number) =>
  new Intl.NumberFormat("fr-FR").format(value).replace(/[  ]/g, " ");

export function ageBucketLabel(
  b: { min: number; max: number; unit: "months" | "years" },
  lang: Lang,
) {
  const unit = b.unit === "months" ? (lang === "ar" ? "أشهر" : "mois") : lang === "ar" ? "سنوات" : "ans";
  return `${b.min}-${b.max} ${unit}`;
}

/** Order lines store the size as text, such as "3 years" or "1-2 years". */
export function storedSizeLabel(sizeName: string, lang: Lang) {
  const m = /^(\d+)(?:-(\d+))? (months|years)$/.exec(sizeName);
  if (!m) return sizeName;
  const name = Number(m[1]);
  return sizeLabel({ name, maxName: m[2] ? Number(m[2]) : name, unitName: m[3] as Size["unitName"] }, lang);
}
