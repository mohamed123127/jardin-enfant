"use client";

import { useRef, useState } from "react";
import { useLang } from "@/lib/i18n";
import { SectionHeading } from "./SectionHeading";

export function Testimonials() {
  const { t } = useLang();
  const track = useRef<HTMLUListElement>(null);
  const [index, setIndex] = useState(0);
  const reviews = [
    { text: t.review1, by: t.review1By, img: 1 },
    { text: t.review2, by: t.review2By, img: 2 },
    { text: t.review3, by: t.review3By, img: 3 },
  ];

  const go = (i: number) => {
    const el = track.current;
    if (!el) return;
    const next = (i + reviews.length) % reviews.length;
    const child = el.children[next] as HTMLElement;
    el.scrollTo({ left: child.offsetLeft - el.offsetLeft, behavior: "smooth" });
    setIndex(next);
  };

  return (
    <section className="mx-auto max-w-[1440px] px-4 pt-10 md:px-8 md:pt-14 lg:px-12">
      <SectionHeading title={t.reviewsTitle} />
      <div className="relative mt-6">
        <ul
          ref={track}
          onScroll={(e) => {
            const el = e.currentTarget;
            const w = (el.children[0] as HTMLElement).offsetWidth;
            setIndex(Math.round(Math.abs(el.scrollLeft) / (w + 16)));
          }}
          className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto md:grid md:grid-cols-3 md:gap-6 md:overflow-visible"
        >
          {reviews.map((r) => (
            <li key={r.by} className="w-[86%] shrink-0 snap-center md:w-auto">
              <figure className="flex items-center gap-4 rounded-[20px] bg-white p-4 shadow-[0_8px_24px_-14px_rgba(46,90,20,0.35)] ring-1 ring-eid-line">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/eid/avatar-${r.img}.jpg`} alt="" className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-eid-gold-soft" />
                <figcaption className="min-w-0">
                  <blockquote className="text-[12px] italic leading-snug text-eid-ink md:text-[13px]">“{r.text}”</blockquote>
                  <p className="mt-1.5 text-[12px] font-bold text-eid-ink">{r.by}</p>
                  <p className="text-xs tracking-widest text-eid-gold" aria-label="5/5">★★★★★</p>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex items-center justify-center gap-2 md:hidden">
          {reviews.map((_, i) => (
            <button key={i} type="button" onClick={() => go(i)} aria-label={`${i + 1}`} className={`h-1.5 rounded-full ${i === index ? "w-4 bg-eid-green" : "w-1.5 bg-eid-green/30"}`} />
          ))}
        </div>
      </div>
    </section>
  );
}
