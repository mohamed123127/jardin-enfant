"use client";

import Link from "next/link";
import { useLang } from "@/lib/i18n";
import { HeartOutline, Mosque, Star4 } from "../eid/Ornaments";

export function ShopBanner() {
  const { t } = useLang();
  return (
    <section className="relative isolate mt-10 overflow-hidden rounded-[28px] bg-gradient-to-r from-[#fdf0b8] via-[#fcf3c8] to-[#eef0b4] md:rounded-[40px]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/eid/shop-baby.jpg" alt="" className="absolute inset-y-0 start-0 hidden h-full w-[26%] object-cover object-top [mask-image:linear-gradient(to_right,black_70%,transparent)] md:block rtl:[mask-image:linear-gradient(to_left,black_70%,transparent)]" />
      <Mosque className="absolute -end-2 bottom-0 h-24 w-36 text-eid-leaf/50 md:h-32 md:w-48" />
      <Star4 className="absolute start-[24%] top-6 hidden h-8 w-8 text-eid-gold md:block" />
      <div className="relative px-6 py-8 text-center md:py-10">
        <p className="font-display text-[22px] font-extrabold leading-tight text-eid-green md:text-[30px]">
          {t.shopBannerLine1}
          <br />
          {t.shopBannerLine2} <HeartOutline className="inline-block h-5 w-5 text-eid-green" />
        </p>
        <Link href="/" className="mt-4 inline-flex items-center gap-2 rounded-full bg-eid-green px-7 py-3 text-sm font-bold text-white hover:bg-eid-olive">
          {t.shopBannerCta} <span aria-hidden className="rtl:-scale-x-100">→</span>
        </Link>
      </div>
    </section>
  );
}
