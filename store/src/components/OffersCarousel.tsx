"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLang } from "@/lib/i18n";
import type { ProductOffer } from "@/lib/types";
import { CloudImage } from "./CloudImage";
import { Price } from "./Price";

/** Time each offer stays on screen. */
const SLIDE_MS = 5000;

/** What the offer takes off one piece of the linked product. None while that product is on promotion. */
function discountOf(o: ProductOffer) {
  const { sellingPrice, oldPrice } = o.linked;
  if (o.discountType == null || o.discountValue == null) return 0;
  if (oldPrice != null && oldPrice > sellingPrice) return 0;
  const raw = o.discountType === "percent" ? Math.floor((sellingPrice * o.discountValue) / 100) : o.discountValue;
  return Math.max(0, Math.min(raw, sellingPrice));
}

/** The offers of a product, one at a time: arrows to move, and the next one comes by itself every 5 seconds. */
export function OffersCarousel({ offers }: { offers: ProductOffer[] }) {
  const { lang, t } = useLang();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  // Bumped by a manual move, so the 5 seconds start again from that moment.
  const [round, setRound] = useState(0);
  const count = offers.length;
  const current = Math.min(index, count - 1);

  useEffect(() => {
    if (count < 2 || paused) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % count), SLIDE_MS);
    return () => clearInterval(timer);
  }, [count, paused, round]);

  const go = useCallback(
    (to: number) => {
      setIndex(((to % count) + count) % count);
      setRound((r) => r + 1);
    },
    [count],
  );
  const touchX = useRef<number | null>(null);

  if (count === 0) return null;
  const offer = offers[current];
  const discount = discountOf(offer);
  const linked = offer.linked;
  const text = lang === "ar" ? offer.textAr : offer.textFr;
  const badge =
    discount > 0 && offer.discountValue != null
      ? offer.discountType === "percent"
        ? t.offerPercent(offer.discountValue)
        : t.offerAmount(offer.discountValue)
      : null;

  return (
    <section
      aria-label={t.offersLabel}
      className="mt-8 rounded-[28px] bg-neutral-100 p-4 sm:p-5"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={(e) => {
        setPaused(true);
        touchX.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        const start = touchX.current;
        touchX.current = null;
        setPaused(false);
        if (start == null || count < 2) return;
        const dx = e.changedTouches[0].clientX - start;
        // A swipe to the left shows the next offer, mirrored in Arabic.
        if (Math.abs(dx) > 40) go(current + ((dx < 0) === (lang !== "ar") ? 1 : -1));
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-extrabold">{text}</h2>
        {count > 1 && (
          <div className="flex shrink-0 items-center gap-1.5">
            <button type="button" aria-label={t.offerPrev} onClick={() => go(current - 1)} className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-lg font-bold shadow-sm ring-1 ring-black/5 hover:bg-neutral-50 rtl:rotate-180">‹</button>
            <button type="button" aria-label={t.offerNext} onClick={() => go(current + 1)} className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-lg font-bold shadow-sm ring-1 ring-black/5 hover:bg-neutral-50 rtl:rotate-180">›</button>
          </div>
        )}
      </div>

      <Link href={`/store/${linked.id}`} className="mt-3 flex gap-4 rounded-2xl bg-white p-3 ring-1 ring-black/5 transition hover:shadow-md">
        <div className="relative h-28 w-24 shrink-0 overflow-hidden rounded-xl bg-neutral-100 sm:h-32 sm:w-28">
          {linked.imagePath && <CloudImage path={linked.imagePath} alt={linked.name} fill sizes="112px" className="object-cover" />}
          {badge && <span className="absolute start-1.5 top-1.5 rounded bg-sale px-1.5 py-0.5 text-[10px] font-bold text-white">{badge}</span>}
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-between">
          <p className="line-clamp-2 text-sm font-semibold">{linked.name}</p>
          <div className="flex items-end justify-between gap-2">
            <div>
              {discount > 0 && <span className="price text-xs text-neutral-400 line-through">{linked.sellingPrice} DA</span>}
              <div>
                <Price value={linked.sellingPrice - discount} className="text-lg text-brand-dark" />
              </div>
              {discount > 0 && <p className="mt-0.5 text-[11px] font-semibold text-ok">{t.offerWithThis}</p>}
            </div>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-foreground text-xl font-bold leading-none" aria-hidden>+</span>
          </div>
        </div>
      </Link>

      {count > 1 && (
        <div className="mt-3 flex justify-center gap-1.5" role="tablist">
          {offers.map((o, i) => (
            <button key={o.id} type="button" role="tab" aria-selected={i === current} aria-label={`${i + 1}/${count}`} onClick={() => go(i)} className={`h-1.5 rounded-full transition-all ${i === current ? "w-6 bg-foreground" : "w-3 bg-neutral-300"}`} />
          ))}
        </div>
      )}
    </section>
  );
}
