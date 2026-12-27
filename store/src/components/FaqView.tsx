"use client";

import { SOCIAL_LINKS, WHATSAPP_URL } from "@/data/footer-links";
import { useLang } from "@/lib/i18n";
import { SectionHeading } from "./eid/SectionHeading";

export function FaqView() {
  const { t } = useLang();
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-8 md:py-14">
      <SectionHeading eyebrow={t.faqEyebrow} title={t.faqTitle} />
      <p className="mt-3 text-center text-[14px] text-eid-ink/70">{t.faqSub}</p>

      <nav className="mt-6 flex flex-wrap justify-center gap-2">
        {t.faqSections.map((s) => (
          <a key={s.id} href={`#${s.id}`} className="rounded-full bg-eid-cream px-4 py-1.5 text-[13px] font-semibold text-eid-green ring-1 ring-eid-line hover:bg-eid-gold-soft/60">
            {s.title}
          </a>
        ))}
      </nav>

      <div className="mt-8 space-y-10">
        {t.faqSections.map((s) => (
          <section key={s.id} id={s.id} className="scroll-mt-28">
            <h2 className="mb-3 font-display text-[20px] font-extrabold text-eid-green">{s.title}</h2>
            <div className="space-y-2">
              {s.items.map((it) => (
                <details key={it.q} className="group rounded-2xl bg-white px-4 py-3 ring-1 ring-eid-line open:bg-eid-cream/60">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[14px] font-bold text-eid-ink [&::-webkit-details-marker]:hidden">
                    {it.q}
                    <span aria-hidden className="shrink-0 text-xl leading-none text-eid-gold transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <div className="mt-2 space-y-1.5 text-[14px] leading-relaxed text-eid-ink/80">
                    {(Array.isArray(it.a) ? it.a : [it.a]).map((line) => (
                      <p key={line}>{line}</p>
                    ))}
                  </div>
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>

      <div className="mt-12 rounded-3xl bg-eid-cream p-6 text-center ring-1 ring-eid-line">
        <h2 className="font-display text-[18px] font-extrabold text-eid-green">{t.faqStillTitle}</h2>
        <p className="mt-1 text-[14px] text-eid-ink/80">{t.faqStillText}</p>
        <div className="mt-4 flex flex-wrap justify-center gap-2 text-[13px] font-semibold">
          <a href="tel:0797423898" dir="ltr" className="rounded-full bg-eid-green px-4 py-2 text-white">0797 42 38 98</a>
          <a href={WHATSAPP_URL} target="_blank" rel="noreferrer" className="rounded-full bg-eid-green px-4 py-2 text-white">WhatsApp</a>
          <a href="mailto:jardinenfant23@gmail.com" className="rounded-full bg-eid-green px-4 py-2 text-white">E-mail</a>
          {SOCIAL_LINKS.map((l) => (
            <a key={l.id} href={l.href} target="_blank" rel="noreferrer" className="rounded-full bg-eid-green px-4 py-2 text-white">{l.label}</a>
          ))}
        </div>
      </div>
    </div>
  );
}
