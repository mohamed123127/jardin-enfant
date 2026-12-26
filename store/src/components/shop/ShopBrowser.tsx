"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { useLang } from "@/lib/i18n";
import {
  applyFilters,
  priceBounds,
  NO_FILTERS,
  parseAge,
  parseCat,
  parseCategory,
  uniqueColors,
  type Filters,
  type Sort,
} from "@/lib/shop";
import type { Category, ProductListItem } from "@/lib/types";
import { EidProductCard } from "../eid/EidProductCard";
import { FilterSidebar } from "./FilterSidebar";
import { Pagination } from "./Pagination";
import { ShopBanner } from "./ShopBanner";

const PAGE_SIZE = 9;

/** Boutique grid with filters. Filtering happens in the browser: the API returns every visible product at once. */
export function ShopBrowser({ products, categories }: { products: ProductListItem[]; categories: Category[] }) {
  const { t } = useLang();
  const params = useSearchParams();
  const [filters, setFilters] = useState<Filters>(() => ({
    ...NO_FILTERS,
    category: parseCategory(params.get("c")),
    age: parseAge(params.get("age")),
    cat: parseCat(params.get("cat"), categories),
  }));
  const [page, setPage] = useState(1);
  // Picking an entry of the header menu changes only the address: the filters follow it.
  const [seen, setSeen] = useState(params.toString());
  if (seen !== params.toString()) {
    setSeen(params.toString());
    setFilters((f) => ({
      ...f,
      category: parseCategory(params.get("c")),
      age: parseAge(params.get("age")),
      cat: parseCat(params.get("cat"), categories),
    }));
    setPage(1);
  }
  const [drawer, setDrawer] = useState(false);
  const [now] = useState(() => Date.now());

  const colors = useMemo(() => uniqueColors(products), [products]);
  const bounds = useMemo(() => priceBounds(products), [products]);
  const filtered = useMemo(() => applyFilters(products, filters, now), [products, filters, now]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const visible = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const change = (patch: Partial<Filters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setPage(1);
  };
  const sidebar = <FilterSidebar filters={filters} colors={colors} kinds={categories} priceBounds={bounds} onChange={change} />;

  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-4 md:px-8 lg:px-12 mt-8">
     
      <div className="grid gap-6 lg:grid-cols-[210px_1fr] lg:gap-8">
        <aside className="max-lg:hidden">{sidebar}</aside>

        <div>
          {/* <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setDrawer(true)}
              className="rounded-full bg-white px-4 py-2 text-[13px] font-bold text-eid-green shadow-sm ring-1 ring-eid-line lg:hidden"
            >
              ☰ {t.filters}
            </button>
            <label className="flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-[13px] shadow-sm ring-1 ring-eid-line">
              <span className="font-bold text-eid-ink max-sm:hidden">{t.sortBy}</span>
              <select
                value={filters.sort}
                onChange={(e) => change({ sort: e.target.value as Sort })}
                className="cursor-pointer bg-transparent py-1 font-medium text-eid-ink outline-none"
                aria-label={t.sortBy}
              >
                <option value="relevance">{t.sortRelevance}</option>
                <option value="newest">{t.sortNewest}</option>
                <option value="priceAsc">{t.sortPriceAsc}</option>
                <option value="priceDesc">{t.sortPriceDesc}</option>
              </select>
            </label>
            <span className="ms-auto flex h-9 w-9 items-center justify-center rounded-lg bg-eid-green text-white" title={t.gridView} role="img" aria-label={t.gridView}>
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden><rect x="3" y="3" width="8" height="8" rx="1.5" /><rect x="13" y="3" width="8" height="8" rx="1.5" /><rect x="3" y="13" width="8" height="8" rx="1.5" /><rect x="13" y="13" width="8" height="8" rx="1.5" /></svg>
            </span>
          </div> */}

          {visible.length === 0 ? (
            <p className="py-20 text-center text-sm font-semibold text-eid-muted">{t.noResults}</p>
          ) : (
            <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5">
              {visible.map((p) => (
                <EidProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
          <Pagination page={current} pages={pages} onChange={(p) => { setPage(p); window.scrollTo({ top: 0, behavior: "smooth" }); }} />
        </div>
      </div>

      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={t.filters}>
          <button type="button" className="absolute inset-0 bg-black/40" aria-label={t.closeMenu} onClick={() => setDrawer(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-[28px] bg-eid-cream p-4 pb-24">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-xl font-extrabold text-eid-green">{t.filters} · {t.resultsCount(filtered.length)}</h2>
              <button type="button" onClick={() => change({ ...NO_FILTERS, sort: filters.sort })} className="text-[12px] font-bold text-eid-olive underline">
                {t.filtersReset}
              </button>
            </div>
            {sidebar}
            <div className="fixed inset-x-0 bottom-0 bg-eid-cream/95 p-4 backdrop-blur">
              <button type="button" onClick={() => setDrawer(false)} className="w-full rounded-full bg-eid-green py-3 text-sm font-bold text-white">
                {t.filtersApply}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
