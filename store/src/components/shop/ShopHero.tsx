"use client";

import { useLang } from "@/lib/i18n";
import { HeartOutline, Lantern, Leaves, Star4 } from "../eid/Ornaments";

export function ShopHero() {
  const { t } = useLang();
  return (
    <section className="relative isolate overflow-hidden rounded-b-[40px] bg-gradient-to-br from-[#fff7dc] via-[#fcf0c4] to-[#f3f0b4] md:rounded-b-[60px]">
      <Lantern className="eid-float absolute start-[8%] top-0 hidden h-24 w-9 md:block" />
      <Lantern className="eid-float absolute end-[3%] top-0 h-20 w-8 md:h-28 md:w-11" />
      <Star4 className="absolute start-[3%] top-[26%] h-6 w-6 text-eid-gold" />
      <Star4 className="absolute start-[44%] top-[14%] hidden h-4 w-4 text-eid-gold md:block" />
      <Leaves className="pointer-events-none absolute -start-3 bottom-0 h-24 w-20 md:h-40 md:w-32 rtl:-scale-x-100" />
      <div className="mx-auto grid max-w-[1440px] items-end md:min-h-[300px] md:grid-cols-[1fr_1fr] lg:min-h-[340px]">
        <div className="relative z-10 px-6 pb-4 pt-8 text-center md:ps-20 md:pb-12 md:text-start">
          <h1 className="font-display text-[56px] font-extrabold leading-none text-eid-green md:text-[84px] lg:text-[104px]">
            {t.shop}
            <HeartOutline className="ms-1 inline-block h-6 w-6 -translate-y-6 text-eid-green md:h-9 md:w-9 md:-translate-y-10" />
          </h1>
          <p className="mt-2 text-[15px] font-semibold leading-snug text-eid-ink md:mt-4 md:text-xl">
            {t.shopHeroSub1}
            <br />
            {t.shopHeroSub2}
          </p>
          <span className="mx-auto mt-2 block h-1 w-40 rounded-full bg-eid-gold md:mx-0 md:w-56" aria-hidden />
        </div>
        <div className="relative z-0 -mt-2 md:mt-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/eid/shop-hero-kids.jpg"
            alt=""
            className="mx-auto block h-auto max-h-[300px] w-full object-cover object-top [mask-image:linear-gradient(to_bottom,transparent,black_20%)] md:max-h-none md:[mask-image:linear-gradient(to_right,transparent,black_20%)] md:rtl:[mask-image:linear-gradient(to_left,transparent,black_20%)]"
          />
        </div>
      </div>
    </section>
  );
}
