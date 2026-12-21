"use client";

import Link from "next/link";
import { useLang } from "@/lib/i18n";

export function OfferBanner() {
  const { t } = useLang();
  return (
    <section className="mx-auto max-w-[1440px] px-4 pt-10 md:px-8 md:pt-14 lg:px-12">
      <div className="relative isolate overflow-hidden rounded-[24px] bg-[#fdf3cf] shadow-[0_12px_32px_-16px_rgba(232,154,0,0.7)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/eid/offer-banner.jpg" alt="" className="absolute inset-0 -z-10 h-full w-full object-cover rtl:-scale-x-100" />
        <div className="relative mx-auto max-w-xl px-6 py-10 text-center md:py-14">
          <p className="font-display text-[22px] font-extrabold text-eid-green md:text-[30px]">{t.offerTitle}</p>
          <p className="mt-1 font-display text-[40px] font-extrabold leading-none text-eid-gold-deep md:text-[60px]">{t.offerHeadline}</p>
          <p className="mt-3 text-sm font-semibold text-eid-ink md:text-base">{t.offerSub}</p>
          <Link
            href="/store"
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-eid-green px-6 py-3 text-sm font-bold text-white hover:bg-eid-olive"
          >
            {t.offerCta}
            <span aria-hidden className="rtl:-scale-x-100">→</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
