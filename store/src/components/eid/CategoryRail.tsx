"use client";

import Link from "next/link";
import { CATS } from "@/data/category-rail";
import { useLang } from "@/lib/i18n";
import { SectionHeading } from "./SectionHeading";


export function CategoryRail() {
  const { t } = useLang();
  return (
    <section className="mx-auto max-w-[1440px] px-4 pt-10 md:px-8 md:pt-12 lg:px-12">
      <SectionHeading eyebrow={t.catEyebrow} title={t.catTitle} />
      <ul className="no-scrollbar -mx-4 mt-6 flex gap-4 overflow-x-auto px-4 pb-2 md:mx-0 md:mx-0 md:justify-center md:gap-8 md:overflow-visible md:px-0">
        {CATS.map((c) => (
          <li key={c.key} className="shrink-0 w-[84px] md:w-[150px]">
            <Link href={c.href} className="group flex flex-col items-center gap-2">
              <span className="block aspect-square w-full overflow-hidden rounded-full bg-eid-gold-soft/60 ring-4 ring-eid-sand transition-transform group-hover:scale-105">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={c.img} alt="" className="h-full w-full object-cover" />
              </span>
              <span className="text-[12px] font-semibold text-eid-ink md:text-[13px]">{t[c.key]}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
