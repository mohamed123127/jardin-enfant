"use client";

import { TELEGRAM_URL } from "@/data/telegram";
import { useLang } from "@/lib/i18n";
import { Leaves } from "./Ornaments";

function PlaneIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M21.9 4.3 18.6 19.9c-.2 1.1-.9 1.4-1.8.9l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.4-5.1 9.3-8.4c.4-.4-.1-.6-.6-.2L6 13.4 1.1 11.9c-1.1-.3-1.1-1.1.2-1.6L20.5 2.9c.9-.3 1.7.2 1.4 1.4z" />
    </svg>
  );
}

/** Telegram badge: a blue rounded square with the white paper plane, and three small sparks. */
function TelegramBadge() {
  return (
    <div className="relative h-20 w-20 shrink-0 md:h-24 md:w-24">
      <span className="absolute -start-2 top-0 h-3 w-0.5 rotate-[-30deg] rounded-full bg-eid-olive" aria-hidden />
      <span className="absolute -top-1.5 start-3 h-3 w-0.5 rotate-[15deg] rounded-full bg-eid-olive" aria-hidden />
      <span className="absolute -start-3 top-4 h-0.5 w-3 rotate-[-10deg] rounded-full bg-eid-olive" aria-hidden />
      <div className="flex h-full w-full rotate-[-8deg] items-center justify-center rounded-[26px] bg-gradient-to-br from-[#4fc3f7] to-[#1e88e5] text-white shadow-[0_14px_24px_-10px_rgba(30,136,229,0.7)] ring-1 ring-white/40">
        <PlaneIcon className="h-1/2 w-1/2" />
      </div>
    </div>
  );
}

/** Slim invitation to the Telegram channel. */
export function Newsletter() {
  const { t } = useLang();

  return (
    <section className="mx-auto max-w-[1440px] px-4 pt-10 md:px-8 md:pt-14 lg:px-12">
      <div className="relative isolate overflow-hidden rounded-[28px] bg-gradient-to-r from-[#eef3e3] via-[#f4f7ea] to-[#eef3e3] px-6 py-6 ring-1 ring-eid-line md:px-12 md:py-7">
        <Leaves className="pointer-events-none absolute -bottom-3 end-4 -z-10 h-20 w-16 text-eid-leaf opacity-40 rtl:-scale-x-100" />
        <Leaves className="pointer-events-none absolute -bottom-3 start-2 -z-10 h-14 w-12 text-eid-leaf opacity-25" />

        <div className="flex flex-col items-center gap-5 text-center md:flex-row md:justify-between md:gap-8 md:text-start">
          <TelegramBadge />
          <span className="hidden h-16 w-px bg-eid-olive/60 md:block" aria-hidden />
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-xl font-extrabold text-eid-ink md:text-2xl">{t.nlBannerTitle}</h2>
            <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-eid-ink/80">{t.nlBannerText}</p>
          </div>
          <a
            href={TELEGRAM_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-full bg-eid-green px-9 py-3.5 text-sm font-bold text-white shadow-md shadow-black/15 transition hover:-translate-y-0.5 hover:bg-eid-olive md:w-auto"
          >
            <PlaneIcon />
            {t.nlJoinNow}
          </a>
        </div>
      </div>
    </section>
  );
}
