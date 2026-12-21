"use client";

import { useLang } from "@/lib/i18n";

const icon = "h-7 w-7 text-eid-green";
const svg = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", className: icon, "aria-hidden": true } as const;

export function TrustBar() {
  const { t } = useLang();
  const items = [
    { title: t.trustDeliveryTitle, sub: t.trustDeliverySub, icon: <svg {...svg}><path d="M2 6h12v10H2zM14 10h4l3 3v3h-7" /><circle cx="7" cy="18" r="2" /><circle cx="17" cy="18" r="2" /></svg> },
    { title: t.trustPayTitle, sub: t.trustPaySub, icon: <svg {...svg}><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" /><path d="M8.5 12l2.5 2.5L16 9.5" /></svg> },
    { title: t.trustExchangeTitle, sub: t.trustExchangeSub, icon: <svg {...svg}><path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5" /></svg> },
    { title: t.trustSupportTitle, sub: t.trustSupportSub, icon: <svg {...svg}><path d="M4 14v-2a8 8 0 0 1 16 0v2" /><rect x="3" y="14" width="4" height="6" rx="1.5" /><rect x="17" y="14" width="4" height="6" rx="1.5" /></svg> },
  ];
  return (
    <section className="mx-auto max-w-[1440px] px-4 pt-6 md:px-8 lg:px-12">
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
        {items.map((i) => (
          <li key={i.title} className="flex flex-col items-center gap-1 rounded-2xl bg-eid-sand/70 px-3 py-5 text-center ring-1 ring-eid-line">
            {i.icon}
            <span className="mt-1 text-[13px] font-bold text-eid-ink">{i.title}</span>
            <span className="text-[11px] text-eid-muted">{i.sub}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
