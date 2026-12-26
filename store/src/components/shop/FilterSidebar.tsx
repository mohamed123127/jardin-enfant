"use client";

import { ageBucketLabel } from "@/lib/format";
import { useLang } from "@/lib/i18n";
import { formatPrice } from "@/lib/format";
import { AGE_BUCKETS, CATEGORIES, FAMILY_HEX, PRICE_STEP, type Category, type Filters } from "@/lib/shop";
import type { Category as ProductKind, ColorFamily } from "@/lib/types";

type Props = {
  filters: Filters;
  colors: ColorFamily[];
  kinds: ProductKind[];
  priceBounds: [number, number];
  onChange: (patch: Partial<Filters>) => void;
};

const CATEGORY_LABEL = { girl: "navGirls", boy: "navBoys", new: "navNew" } as const;

export function FilterSidebar({ filters, colors, kinds, priceBounds, onChange }: Props) {
  const { t, lang } = useLang();

  return (
    <div className="space-y-4">
      <Card title={t.filterCategories} icon={<GridIcon />}>
        <ul>
          {CATEGORIES.filter((c: Category) => c !== "promo").map((c: Category) => (
            <li key={c} className="border-b border-eid-line last:border-0">
              <button
                type="button"
                aria-pressed={filters.category === c}
                onClick={() => onChange({ category: filters.category === c ? "all" : c })}
                className={`flex w-full items-center gap-2.5 py-2.5 text-[13px] ${filters.category === c ? "font-bold text-eid-green" : "text-eid-ink"}`}
              >
                <span className={`h-3.5 w-3.5 rounded-full border-2 ${filters.category === c ? "border-eid-green bg-eid-gold" : "border-eid-gold"}`} />
                <span className="flex-1 text-start">{t[CATEGORY_LABEL[c as keyof typeof CATEGORY_LABEL]]}</span>
                <span aria-hidden className="text-eid-muted rtl:-scale-x-100">›</span>
              </button>
            </li>
          ))}
          {kinds.map((k) => {
            const on = filters.cat === k.id;
            return (
              <li key={`cat-${k.id}`} className="border-b border-eid-line last:border-0">
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => onChange({ cat: on ? null : k.id })}
                  className={`flex w-full items-center gap-2.5 py-2.5 text-[13px] ${on ? "font-bold text-eid-green" : "text-eid-ink"}`}
                >
                  <span className={`h-3.5 w-3.5 rounded-full border-2 ${on ? "border-eid-green bg-eid-gold" : "border-eid-gold"}`} />
                  <span className="flex-1 text-start">{lang === "ar" ? k.nameAr : k.nameFr}</span>
                  <span aria-hidden className="text-eid-muted rtl:-scale-x-100">›</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card title={t.filterSize} icon={<ShirtIcon />}>
        <div className="flex flex-wrap gap-2 pt-1">
          {AGE_BUCKETS.map((b) => {
            const on = filters.age === b.id;
            return (
              <button
                key={b.id}
                type="button"
                aria-pressed={on}
                onClick={() => onChange({ age: on ? null : b.id })}
                className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition ${
                  on ? "bg-eid-green text-white shadow-sm shadow-eid-green/30" : "bg-white text-eid-ink ring-1 ring-eid-line hover:ring-eid-olive"
                }`}
              >
                {ageBucketLabel(b, lang)}
              </button>
            );
          })}
        </div>
      </Card>

      {colors.length > 0 && (
        <Card title={t.filterColor} icon={<PaletteIcon />}>
          <div className="flex flex-wrap gap-2.5 pt-1">
            {colors.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={filters.color === c}
                aria-label={t[`color_${c}`]}
                title={t[`color_${c}`]}
                onClick={() => onChange({ color: filters.color === c ? null : c })}
                className={`h-6 w-6 rounded-full ring-offset-2 ring-offset-eid-sand ${filters.color === c ? "ring-2 ring-eid-green" : "ring-1 ring-black/10"}`}
                style={{ backgroundColor: FAMILY_HEX[c] }}
              />
            ))}
          </div>
        </Card>
      )}

      {priceBounds[1] > priceBounds[0] && (
        <Card title={t.filterPrice} icon={<TagIcon />}>
          <PriceRange bounds={priceBounds} value={filters.price} onChange={(price) => onChange({ price })} />
        </Card>
      )}
    </div>
  );
}

function Card({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-[18px] bg-eid-sand/80 px-5 py-4 ring-1 ring-eid-line">
      <h3 className="mb-2 flex items-center gap-2 font-display text-[17px] font-extrabold text-eid-green">
        <span className="text-eid-green">{icon}</span>
        {title}
      </h3>
      {children}
    </section>
  );
}

/** Min/max price slider. Covering the whole range means "any price" (null). */
function PriceRange({ bounds: [lo, hi], value, onChange }: { bounds: [number, number]; value: [number, number] | null; onChange: (v: [number, number] | null) => void }) {
  const { t } = useLang();
  const [a, b] = value ?? [lo, hi];
  const pct = (n: number) => ((n - lo) / (hi - lo)) * 100;
  const set = (min: number, max: number) => onChange(min <= lo && max >= hi ? null : [min, max]);

  return (
    <div className="pt-1">
      <div className="relative h-6">
        <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-eid-line" />
        <div
          className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-eid-green"
          style={{ insetInlineStart: `${pct(a)}%`, insetInlineEnd: `${100 - pct(b)}%` }}
        />
        <input
          type="range"
          min={lo}
          max={hi}
          step={PRICE_STEP}
          value={a}
          aria-label={t.priceMin}
          onChange={(e) => set(Math.min(Number(e.target.value), b), b)}
          // when both thumbs meet at the top end, the min thumb must stay grabbable
          className={`dual-range absolute inset-0 h-6 w-full ${a > lo + (hi - lo) / 2 ? "z-20" : "z-10"}`}
        />
        <input
          type="range"
          min={lo}
          max={hi}
          step={PRICE_STEP}
          value={b}
          aria-label={t.priceMax}
          onChange={(e) => set(a, Math.max(Number(e.target.value), a))}
          className="dual-range absolute inset-0 z-[15] h-6 w-full"
        />
      </div>
      <div className="mt-3 flex items-center justify-between gap-1 text-[12px] font-bold text-eid-green">
        <span className="whitespace-nowrap rounded-full bg-white px-2.5 py-1 ring-1 ring-eid-line">{formatPrice(a)} DA</span>
        <span aria-hidden className="text-eid-muted">–</span>
        <span className="whitespace-nowrap rounded-full bg-white px-2.5 py-1 ring-1 ring-eid-line">{formatPrice(b)} DA</span>
      </div>
    </div>
  );
}

const ic = { viewBox: "0 0 24 24", className: "h-5 w-5", fill: "currentColor", "aria-hidden": true } as const;
const GridIcon = () => <svg {...ic}><rect x="3" y="3" width="8" height="8" rx="2" /><rect x="13" y="3" width="8" height="8" rx="2" /><rect x="3" y="13" width="8" height="8" rx="2" /><rect x="13" y="13" width="8" height="8" rx="2" /></svg>;
const ShirtIcon = () => <svg {...ic}><path d="M8 3L2 7l3 4 2-1v11h10V10l2 1 3-4-6-4a4 4 0 0 1-8 0z" /></svg>;
const TagIcon = () => <svg {...ic}><path d="M3 12V4h8l10 10-8 8z" /><circle cx="7.5" cy="8.5" r="1.5" fill="#fdf8ec" /></svg>;
const PaletteIcon = () => <svg {...ic}><path d="M12 2a10 10 0 1 0 0 20c1.5 0 2-1 1.5-2-.6-1.2.2-2.5 1.6-2.5H18a4 4 0 0 0 4-4C22 6 17.5 2 12 2z" /></svg>;
