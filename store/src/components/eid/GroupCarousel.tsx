"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLang } from "@/lib/i18n";
import type { Group, ProductListItem } from "@/lib/types";
import { EidProductCard } from "./EidProductCard";
import { SectionHeading } from "./SectionHeading";

/**
 * A home page section made from a group of products. The row scrolls sideways:
 * swipe on a phone, arrows on a computer. It has as many cards as the group has products.
 */
export function GroupCarousel({ group, products }: { group: Group; products: ProductListItem[] }) {
  const { lang, t } = useLang();
  const rtl = lang === "ar";
  const row = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ start: true, end: true });

  const measure = useCallback(() => {
    const el = row.current;
    if (!el) return;
    // scrollLeft is 0 at the start in both directions, and negative going on in right-to-left.
    const moved = Math.abs(el.scrollLeft);
    setEdge({ start: moved < 4, end: moved + el.clientWidth >= el.scrollWidth - 4 });
  }, []);

  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure, products.length, lang]);

  const go = (forward: boolean) => {
    const el = row.current;
    if (!el) return;
    const card = el.querySelector("li");
    const step = (card?.getBoundingClientRect().width ?? 240) + 16;
    const sign = (forward ? 1 : -1) * (rtl ? -1 : 1);
    el.scrollBy({ left: sign * step * 2, behavior: "smooth" });
  };

  const arrow =
    "absolute top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white text-eid-green shadow-lg ring-1 ring-eid-line transition hover:bg-eid-sand disabled:pointer-events-none disabled:opacity-0 md:flex";

  return (
    <section className="mx-auto max-w-[1440px] px-4 pt-10 md:px-8 md:pt-14 lg:px-12">
      <SectionHeading title={rtl ? group.nameAr : group.nameFr} />
      <div className="relative mt-6">
        <button type="button" aria-label={t.sliderPrev} disabled={edge.start} onClick={() => go(false)} className={`${arrow} start-0 -translate-x-1/2 rtl:translate-x-1/2`}>
          <Chevron className="rtl:rotate-180" dir="left" />
        </button>
        <ul
          ref={row}
          onScroll={measure}
          className="flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth pb-2 [scrollbar-width:none] md:gap-4 [&::-webkit-scrollbar]:hidden"
        >
          {products.map((p) => (
            <li key={p.id} className="w-[46%] shrink-0 snap-start sm:w-[31%] lg:w-[calc(25%-12px)]">
              <EidProductCard product={p} />
            </li>
          ))}
        </ul>
        <button type="button" aria-label={t.sliderNext} disabled={edge.end} onClick={() => go(true)} className={`${arrow} end-0 translate-x-1/2 rtl:-translate-x-1/2`}>
          <Chevron className="rtl:rotate-180" dir="right" />
        </button>
      </div>
    </section>
  );
}

function Chevron({ dir, className = "" }: { dir: "left" | "right"; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`h-5 w-5 ${className}`} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={dir === "left" ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"} />
    </svg>
  );
}
