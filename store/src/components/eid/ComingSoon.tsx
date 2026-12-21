"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { subscribeToNotify, type SubscribeResult } from "@/app/actions";
import { Logo } from "@/components/Logo";
import { SOCIAL_LINKS } from "@/data/footer-links";
import { TELEGRAM_URL } from "@/data/telegram";
import { useLang } from "@/lib/i18n";
import { Crescent, Leaves, Star4 } from "./Ornaments";
import { SOCIAL_ICONS } from "./SocialIcons";

// A one-second clock. The server snapshot is null, so the numbers only appear
// once the browser's own time is known (no hydration mismatch).
const subscribe = (tick: () => void) => {
  const id = setInterval(tick, 1000);
  return () => clearInterval(id);
};
const nowSeconds = () => Math.floor(Date.now() / 1000);
const noTimeOnServer = () => null;

function TelegramIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M21.9 4.3 18.6 19.9c-.2 1.1-.9 1.4-1.8.9l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.4-5.1 9.3-8.4c.4-.4-.1-.6-.6-.2L6 13.4 1.1 11.9c-1.1-.3-1.1-1.1.2-1.6L20.5 2.9c.9-.3 1.7.2 1.4 1.4z" />
    </svg>
  );
}

/** Asks for an email to write to when the event of the owner comes. */
function NotifyForm() {
  const { t } = useLang();
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | SubscribeResult>("idle");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("sending");
    setState(await subscribeToNotify(email));
  };
  const message = {
    ok: t.csEmailOk,
    invalid: t.csEmailInvalid,
    closed: t.csEmailClosed,
    failed: t.csEmailFailed,
  } as const;

  return (
    <div className="mx-auto mt-7 w-full max-w-md md:mx-0">
      <p className="text-sm font-bold text-eid-green">{t.csNotify}</p>
      {state === "ok" ? (
        <p role="status" className="mt-2 rounded-2xl bg-white/90 px-4 py-3 text-sm font-semibold text-eid-green ring-1 ring-eid-line">✓ {message.ok}</p>
      ) : (
        <form onSubmit={submit} className="mt-2 flex flex-col gap-2 sm:flex-row">
          <input
            type="email"
            required
            dir="ltr"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t.csEmail}
            aria-label={t.csEmail}
            className="min-w-0 flex-1 rounded-full border border-eid-line bg-white/95 px-5 py-3 text-sm text-eid-ink placeholder:text-eid-muted focus:border-eid-green focus:outline-none focus:ring-2 focus:ring-eid-green/20"
          />
          <button
            type="submit"
            disabled={state === "sending"}
            className="rounded-full bg-eid-gold px-6 py-3 text-sm font-extrabold text-eid-green shadow-md shadow-black/10 transition hover:bg-eid-gold-soft disabled:opacity-60"
          >
            {t.csEmailBtn}
          </button>
        </form>
      )}
      {state !== "idle" && state !== "sending" && state !== "ok" && (
        <p role="alert" className="mt-2 text-xs font-semibold text-rose-600">{message[state]}</p>
      )}
    </div>
  );
}

export function ComingSoon({ launchAt, canNotify }: { launchAt: number; canNotify: boolean }) {
  const { t, lang, setLang } = useLang();
  const now = useSyncExternalStore(subscribe, nowSeconds, noTimeOnServer);
  const left = now === null ? null : Math.floor(launchAt / 1000) - now;
  const done = left !== null && left <= 0;

  // Time's up: load the real page. The server decides with its own clock, so
  // if this browser runs ahead we land here again and retry a bit later.
  useEffect(() => {
    if (!done) return;
    const id = setTimeout(
      () => window.location.replace(window.location.pathname === "/coming-soon" ? "/" : window.location.href),
      left! < -3 ? 5000 : 800,
    );
    return () => clearTimeout(id);
  }, [done, left]);

  const s = Math.max(left ?? 0, 0);
  const units = [
    { label: t.csDays, value: Math.floor(s / 86400) },
    { label: t.csHours, value: Math.floor(s / 3600) % 24 },
    { label: t.csMinutes, value: Math.floor(s / 60) % 60 },
    { label: t.csSeconds, value: s % 60 },
  ];

  const opening =
    now === null
      ? null
      : new Intl.DateTimeFormat(lang === "ar" ? "ar-DZ" : "fr-FR", {
          weekday: "long",
          day: "numeric",
          month: "long",
          hour: "2-digit",
          minute: "2-digit",
          timeZone: "Africa/Algiers",
        }).format(launchAt);

  return (
    <div className="flex min-h-screen flex-col bg-eid-cream text-eid-ink">
      <section className="relative isolate flex flex-1 flex-col overflow-hidden bg-[#fdf3cf]">
        {/* top bar */}
        <div className="relative z-20 flex w-full items-center justify-between px-5 py-3 md:px-12 md:py-5 lg:px-20">
          <Logo className="w-[112px] md:w-[150px]" />
          <button
            type="button"
            onClick={() => setLang(lang === "fr" ? "ar" : "fr")}
            className="rounded-full border border-eid-green/25 bg-white/80 px-3 py-1 text-xs font-bold text-eid-green backdrop-blur transition hover:bg-white"
          >
            {lang === "fr" ? "عربي" : "FR"}
          </button>
        </div>

        {/* artwork: strip on phones, full background from tablet up */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/eid/hero-banner.jpg"
          alt=""
          className="block aspect-[8/3] w-full object-cover md:absolute md:inset-0 md:-z-10 md:aspect-auto md:h-full md:object-[70%_center] rtl:md:-scale-x-100"
        />
        {/* cream fade behind the text so it stays readable over the artwork */}
        <div
          className="pointer-events-none absolute inset-y-0 start-0 -z-10 hidden w-[62%] from-[#fdf6dc] via-[#fdf6dc]/80 to-transparent md:block ltr:bg-gradient-to-r rtl:bg-gradient-to-l"
          aria-hidden
        />
        <Star4 className="pointer-events-none absolute start-[44%] top-28 hidden h-5 w-5 text-eid-gold md:block" />
        <Crescent className="pointer-events-none absolute start-[40%] bottom-24 hidden h-9 w-9 text-eid-gold/80 md:block" />

        <div className="relative z-10 flex w-full flex-1 items-center">
          <div className="w-full px-5 pb-12 pt-6 text-center md:w-[54%] md:py-10 md:ps-12 md:text-start lg:ps-20">
            <span className="inline-flex items-center gap-2 rounded-full bg-eid-green px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-eid-gold-soft shadow-md shadow-eid-green/20">
              <Crescent className="h-3.5 w-3.5 text-eid-gold" />
              {t.csBadge}
            </span>

            <h1 className="mt-5 font-display leading-[0.95]">
              <span className="block text-[40px] font-extrabold text-eid-green md:text-[54px] lg:text-[68px] xl:text-[80px]">{t.csTitle1}</span>
              <span className="block text-[44px] font-extrabold text-eid-gold md:text-[60px] lg:text-[76px] xl:text-[90px]">{t.csTitle2}</span>
            </h1>
            <p className="mx-auto mt-4 max-w-md text-sm font-medium leading-relaxed text-eid-ink md:mx-0 md:text-base lg:text-lg">{t.csSub}</p>

            {/* countdown */}
            <div className="mt-7 flex justify-center gap-2 sm:gap-3 md:justify-start rtl:md:justify-end" dir="ltr" role="timer" aria-live="off">
              {(lang === "ar" ? [...units].reverse() : units).map((u, i, arr) => (
                <div key={u.label} className="flex items-start gap-2 sm:gap-3">
                  <div className="flex w-[72px] flex-col items-center rounded-2xl bg-white/90 py-3 shadow-[0_14px_30px_-18px_rgba(46,90,20,0.7)] ring-1 ring-eid-line backdrop-blur sm:w-[88px] lg:w-[104px] lg:py-4">
                    <span className="font-display text-[34px] font-extrabold leading-none text-eid-green tabular-nums sm:text-[42px] lg:text-[52px]">
                      {left === null ? "--" : String(u.value).padStart(2, "0")}
                    </span>
                    <span className="mt-1.5 text-[10px] font-bold uppercase tracking-wider text-eid-muted sm:text-[11px]" dir="auto">
                      {u.label}
                    </span>
                  </div>
                  {i < arr.length - 1 && (
                    <span className="hidden pt-3 font-display text-[34px] font-extrabold leading-none text-eid-gold sm:block lg:pt-4 lg:text-[44px]" aria-hidden>
                      :
                    </span>
                  )}
                </div>
              ))}
            </div>

            <p className="mt-4 min-h-5 text-[13px] font-semibold text-eid-green md:text-sm">
              {done ? t.csOpeningNow : opening && `${t.csOpening} ${opening}`}
            </p>

            {/* stay in touch */}
            <div className="mt-7 flex flex-col items-center gap-3 sm:flex-row md:items-center">
              <a
                href={TELEGRAM_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-eid-green px-6 py-3 text-sm font-bold text-white shadow-lg shadow-eid-green/25 transition hover:-translate-y-0.5 hover:bg-eid-olive"
              >
                <TelegramIcon className="h-4 w-4" />
                {t.nlCta}
              </a>
              <div className="flex items-center gap-2">
                {SOCIAL_LINKS.map((l) => {
                  const Icon = SOCIAL_ICONS[l.id];
                  return (
                    <a
                      key={l.id}
                      href={l.href}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={l.label}
                      className="flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-eid-green ring-1 ring-eid-line transition hover:bg-eid-gold hover:text-eid-green"
                    >
                      <Icon className="h-[18px] w-[18px]" />
                    </a>
                  );
                })}
              </div>
            </div>
            {canNotify && <NotifyForm />}
          </div>
        </div>
      </section>

      <footer className="relative overflow-hidden bg-eid-green py-4 text-center text-xs text-white/80">
        <Leaves className="pointer-events-none absolute -bottom-6 end-4 h-16 w-14 opacity-30" />
        © {new Date(launchAt).getFullYear()} Jardin d&apos;Enfants
      </footer>
    </div>
  );
}
