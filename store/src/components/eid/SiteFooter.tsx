"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FOOTER_ABOUT_LINKS, FOOTER_QUICK_LINKS, SOCIAL_LINKS } from "@/data/footer-links";
import { useLang } from "@/lib/i18n";
import { Logo } from "../Logo";
import { HeartFilled, Leaves } from "./Ornaments";
import { SOCIAL_ICONS } from "./SocialIcons";

/** Light on the landing page (green wave at the bottom), green everywhere else. */
export function SiteFooter() {
  const { t } = useLang();
  const pathname = usePathname();
  const green = pathname !== "/";

  const text = green ? "text-white" : "text-eid-ink";
  const muted = green ? "text-white/90 hover:text-white" : "text-eid-ink/80 hover:text-eid-green";

  const quick = FOOTER_QUICK_LINKS.map(([key, href]) => [t[key], href] as const);
  const about = FOOTER_ABOUT_LINKS.map(([key, href]) => [t[key], href] as const);

  return (
    <footer id="contact" className="mt-14 md:mt-20">
      {green && <Wave className="-mb-px block h-8 w-full text-eid-olive md:h-12" />}
      <div className={`relative ${green ? "bg-eid-olive" : "bg-eid-cream"}`}>
        <Leaves className="pointer-events-none absolute -end-2 -top-6 hidden h-28 w-24 md:block rtl:-scale-x-100" />
        <div className={`mx-auto grid max-w-[1440px] grid-cols-2 gap-x-6 gap-y-8 px-6 pb-10 pt-8 md:grid-cols-[1.2fr_1fr_1fr_1.2fr] md:gap-8 md:px-12 ${text}`}>
          <div className="col-span-2 flex flex-col items-center gap-4 text-center md:col-span-1 md:items-start md:text-start">
            <Logo tone={green ? "light" : "dark"} className="w-40 md:w-44" />
            <p className="flex items-center gap-1.5 text-[13px] font-medium">
              {t.footTagline} <HeartFilled className="h-3.5 w-3.5 text-eid-heart" />
            </p>
            <div className="flex gap-3">
              {SOCIAL_LINKS.map(({ id, label, href }) => {
                const Icon = SOCIAL_ICONS[id];
                return (
                  <a key={id} href={href} aria-label={label} target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className="flex h-10 w-10 items-center justify-center rounded-full bg-eid-gold text-eid-green transition-transform hover:scale-110 md:h-9 md:w-9">
                    <Icon className="h-[18px] w-[18px]" />
                  </a>
                );
              })}
            </div>
          </div>
          <div className={`col-span-2 h-px md:hidden ${green ? "bg-white/20" : "bg-eid-line"}`} aria-hidden />
          <FooterColumn title={t.footQuick}>
            {quick.map(([label, href]) => (
              <li key={label}><Link href={href} className={`block py-0.5 ${muted}`}>{label}</Link></li>
            ))}
          </FooterColumn>
          <FooterColumn title={t.footAbout} id="about">
            {about.map(([label, href]) => (
              <li key={label}><Link href={href} className={`block py-0.5 ${muted}`}>{label}</Link></li>
            ))}
          </FooterColumn>
          <div className="col-span-2 md:col-span-1">
            <h3 className="mb-3 text-[14px] font-extrabold">{t.footContact}</h3>
            <ul className="space-y-2 text-[13px]">
              {[
                { icon: "📞", label: "0797 42 38 98", href: "tel:0797423898", ltr: true },
                { icon: "✉️", label: "jardinenfant23@gmail.com", href: "mailto:jardinenfant23@gmail.com", ltr: true },
              ].map((c) => {
                const body = (
                  <>
                    <span aria-hidden className="shrink-0">{c.icon}</span>
                    <span dir={c.ltr ? "ltr" : undefined} className="min-w-0 truncate">{c.label}</span>
                  </>
                );
                const cls = "flex items-center gap-2 py-0.5";
                return (
                  <li key={c.label}>
                    {c.href ? <a href={c.href} className={`${cls} ${muted}`}>{body}</a> : <span className={cls}>{body}</span>}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
        <Wave className={`block h-10 w-full md:h-14 ${green ? "text-eid-green" : "text-eid-gold"}`} flip />
      </div>
      <div className="bg-eid-green text-[12px] text-white">
        <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-1 px-6 py-4 text-center md:flex-row md:px-12">
          <p>{t.footRights}</p>
          <p className="flex items-center gap-1">
            {t.footMade} <HeartFilled className="h-3.5 w-3.5 text-eid-heart" /> {t.footMadeFor}
          </p>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, id, children }: { title: string; id?: string; children: React.ReactNode }) {
  return (
    <div id={id}>
      <h3 className="mb-3 text-[14px] font-extrabold">{title}</h3>
      <ul className="space-y-2 text-[13px]">{children}</ul>
    </div>
  );
}

function Wave({ className = "", flip = false }: { className?: string; flip?: boolean }) {
  return (
    <svg viewBox="0 0 1440 80" preserveAspectRatio="none" className={`${className} ${flip ? "-scale-y-100" : ""}`} aria-hidden>
      <path d="M0 40C180 80 360 0 560 30s360 60 560 20 240-30 320-10v40H0z" fill="currentColor" />
    </svg>
  );
}
