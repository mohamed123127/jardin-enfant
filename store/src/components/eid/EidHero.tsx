"use client";

import Link from "next/link";
import { useLang } from "@/lib/i18n";

export function EidHero() {
  const { t, lang } = useLang();
  return (
    <section className="relative isolate overflow-hidden bg-[#fdf3cf]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/eid/hero-banner.jpg"
        alt=""
        className="block aspect-[8/3] w-full object-cover md:absolute md:inset-0 md:-z-10 md:aspect-auto md:h-full rtl:md:-scale-x-100"
      />
      <div className="mx-auto flex max-w-[1440px] items-center md:min-h-[460px] lg:min-h-[560px]">
        <div className="relative z-10 w-full px-6 pb-8 pt-6 text-center md:w-[48%] md:py-12 md:ps-12 md:text-start lg:ps-20">
          <h1 className="font-display leading-[0.95]">
            <span className="block text-[48px] font-extrabold text-eid-green md:text-[64px] lg:text-[80px] xl:text-[96px]">
              {t.heroLine1}
              {lang === "fr" && <span className="ms-2 inline-block align-top text-[0.35em] text-eid-green">♡</span>}
            </span>
            <span className="block text-[56px] font-extrabold text-eid-gold md:text-[76px] lg:text-[92px] xl:text-[112px]">{t.heroLine2}</span>
          </h1>
          <p className="mx-auto mt-4 max-w-sm text-sm font-medium leading-relaxed text-eid-ink md:mx-0 md:mt-6 md:text-base lg:text-lg">
            {t.heroSub}
          </p>
          <Link
            href="/store"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-eid-green px-6 py-3 text-sm font-bold text-white shadow-lg shadow-eid-green/25 transition-colors hover:bg-eid-olive"
          >
            {t.heroCta}
            <span aria-hidden className="rtl:-scale-x-100">→</span>
          </Link>
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-3 z-10 hidden justify-center gap-1.5 md:flex" aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={`h-1.5 rounded-full ${i === 0 ? "w-4 bg-eid-green" : "w-1.5 bg-eid-green/30"}`} />
        ))}
      </div>
    </section>
  );
}
