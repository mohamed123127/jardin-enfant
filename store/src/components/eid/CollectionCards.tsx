"use client";

import Link from "next/link";
import { useLang } from "@/lib/i18n";
import { SectionHeading } from "./SectionHeading";

export function CollectionCards() {
  const { t } = useLang();
  const cards = [
    { title: t.colBoys, sub: t.colBoysSub, href: "/store?c=boy", img: "/eid/card-boys.jpg" },
    { title: t.colGirls, sub: t.colGirlsSub, href: "/store?c=girl", img: "/eid/card-girls.jpg" },
  ];
  return (
    <section className="mx-auto max-w-[1440px] px-4 pt-10 md:px-8 md:pt-14 lg:px-12">
      <SectionHeading eyebrow={t.colEyebrow} title={t.colTitle} />
      <div className="mt-6 grid gap-4 md:grid-cols-2 md:gap-5">
        {cards.map((c) => (
          <article
            key={c.href}
            className="relative isolate flex min-h-[200px] overflow-hidden rounded-[24px] bg-gradient-to-br from-[#fdeeb5] via-[#fbdf8e] to-[#f7cc5f] shadow-[0_10px_30px_-14px_rgba(232,154,0,0.6)] md:min-h-[225px]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={c.img}
              alt=""
              className="absolute inset-y-0 start-0 h-full w-[55%] object-cover object-top [mask-image:linear-gradient(to_right,black_70%,transparent)] rtl:[mask-image:linear-gradient(to_left,black_70%,transparent)]"
            />
            <div className="relative ms-auto flex w-[50%] flex-col justify-center py-5 pe-5 ps-2 md:pe-8">
              <h3 className="font-display text-[26px] font-extrabold leading-[1.05] text-eid-green md:text-[34px]">{c.title}</h3>
              <p className="mt-2 text-[12px] font-medium text-eid-ink md:text-[13px]">{c.sub}</p>
              <Link
                href={c.href}
                className="mt-4 inline-flex w-fit items-center gap-2 rounded-full bg-eid-green px-5 py-2.5 text-[13px] font-bold text-white hover:bg-eid-olive"
              >
                {t.discover}
                <span aria-hidden className="rtl:-scale-x-100">→</span>
              </Link>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
