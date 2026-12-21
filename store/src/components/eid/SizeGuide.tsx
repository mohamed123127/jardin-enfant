"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ageBucketLabel } from "@/lib/format";
import { useLang } from "@/lib/i18n";
import { AGE_BUCKETS } from "@/lib/shop";

/** Quick size guide: picking an age opens the boutique filtered on it. */
export function SizeGuide() {
  const { t, lang } = useLang();
  const router = useRouter();
  const [active, setActive] = useState("2-3a");

  return (
    <section id="size-guide" className="mx-auto max-w-[1440px] scroll-mt-24 px-4 pt-10 md:px-8 lg:px-12">
      <div className="mx-auto max-w-[760px] rounded-[28px] bg-eid-sand/80 px-4 py-6 ring-1 ring-eid-line md:px-8 md:py-8">
        <p className="flex items-center justify-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-eid-green">
          <svg viewBox="0 0 24 24" className="h-4 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <rect x="2" y="6" width="20" height="12" rx="2" />
            <path d="M6 6v5M10 6v3M14 6v5M18 6v3" strokeLinecap="round" />
          </svg>
          {t.sgEyebrow}
        </p>
        <h2 className="mt-3 text-center font-display text-[22px] font-extrabold leading-tight text-eid-ink md:text-[30px]">
          {t.sgTitle}
        </h2>
        <p className="mt-1 text-center text-[13px] text-eid-muted md:text-sm">{t.sgSub}</p>
        <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-5">
          {AGE_BUCKETS.map((b) => (
            <button
              key={b.id}
              type="button"
              aria-pressed={active === b.id}
              onClick={() => {
                setActive(b.id);
                router.push(`/store?age=${b.id}`);
              }}
              className={`rounded-2xl px-3 py-3.5 text-[13px] font-bold shadow-sm transition-colors max-md:odd:last:col-span-2 max-md:odd:last:w-[calc(50%-0.375rem)] max-md:odd:last:justify-self-center md:text-sm ${
                active === b.id ? "bg-eid-green text-white" : "bg-white text-eid-ink hover:bg-eid-gold-soft"
              }`}
            >
              {ageBucketLabel(b, lang)}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
