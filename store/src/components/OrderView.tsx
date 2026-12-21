"use client";

import Link from "next/link";
import { TELEGRAM_URL } from "@/data/telegram";
import { formatPriceSpaced, storedSizeLabel } from "@/lib/format";
import { useLang } from "@/lib/i18n";
import { couponFor, fullPricePieces } from "@/lib/loyalty";
import type { OrderTracking } from "@/lib/types";
import { CopyButton } from "./CopyButton";
import { Price } from "./Price";
import { PurchaseTracker } from "./PurchaseTracker";

const card = "rounded-[24px] bg-white p-6 shadow-[0_8px_24px_-16px_rgba(46,90,20,0.35)] ring-1 ring-eid-line";
const cardTitle = "font-display text-lg font-extrabold text-eid-green";

export function OrderView({ order, couponsEarning }: { order: OrderTracking; couponsEarning: boolean }) {
  const { lang, t } = useLang();
  // No coupon while earning is off, for an order that used one, or that was cancelled or returned.
  const earnsCoupon = couponsEarning && order.discount === 0 && order.status !== "cancelled" && order.status !== "returned";
  const coupon = earnsCoupon
    ? couponFor(fullPricePieces(order.items.map((i) => ({ ...i, price: i.unitPrice }))))
    : 0;
  const when = (iso: string) =>
    new Intl.DateTimeFormat(lang === "ar" ? "ar-DZ" : "fr-FR", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Africa/Algiers",
    }).format(new Date(iso));

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-[28px] bg-eid-green px-6 py-10 text-center text-white md:py-14">
        <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-eid-gold-soft">{t.orderEyebrow}</p>
        <h1 className="mx-auto mt-3 max-w-xl font-display text-[30px] font-extrabold leading-tight md:text-[40px]">
          <span aria-hidden>🎉 </span>{t.orderTitle}
        </h1>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3 text-sm font-bold">
          <span className="rounded-full bg-white px-4 py-1.5 text-eid-green">{t.orderNumber(order.id)}</span>
          <span className="rounded-full bg-eid-gold px-4 py-1.5 text-eid-ink">{t.orderStatus[order.status]}</span>
        </div>
        <p className="mx-auto mt-5 max-w-lg text-sm leading-6 text-white/90">{t.orderLead}</p>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <section className={card}>
            <h2 className={cardTitle}>{t.trackingTitle}</h2>
            {order.trackingNumber ? (
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <span dir="ltr" className="rounded-xl bg-eid-sand px-4 py-2 font-mono text-lg font-bold tracking-wider text-eid-ink">{order.trackingNumber}</span>
                <CopyButton value={order.trackingNumber} />
              </div>
            ) : (
              <p className="mt-3 text-sm leading-6 text-eid-muted">{t.trackingPreparing}</p>
            )}

            {order.trackingNumber && (
              <div className="mt-6 border-t border-eid-line pt-5">
                <h3 className="text-sm font-bold text-eid-ink">{t.timelineTitle}</h3>
                {order.events.length === 0 ? (
                  <p className="mt-2 text-sm text-eid-muted">{t.timelineEmpty}</p>
                ) : (
                  <ol className="mt-4 space-y-4 border-s-2 border-eid-line ps-5">
                    {[...order.events].reverse().map((e, i) => (
                      <li key={`${e.at}-${i}`} className="relative">
                        <span className={`absolute -start-[27px] top-1 h-3 w-3 rounded-full ring-4 ring-white ${i === 0 ? "bg-eid-green" : "bg-eid-line"}`} />
                        <p className="text-sm font-bold text-eid-ink">{e.label}</p>
                        <p className="text-xs text-eid-muted">{when(e.at)}</p>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            )}
          </section>

          <section className={card}>
            <h2 className={cardTitle}>{t.deliveryDetails}</h2>
            <dl className="mt-3 space-y-3 text-sm">
              <div>
                <dt className="text-xs font-bold text-eid-muted">{t.recipient}</dt>
                <dd className="font-semibold text-eid-ink">{order.customerName} · <span dir="ltr">{order.phone}</span></dd>
              </div>
              <div>
                <dt className="text-xs font-bold text-eid-muted">{t.deliveryTo}</dt>
                <dd className="font-semibold text-eid-ink">
                  {lang === "ar" ? order.wilaya.nameAr : order.wilaya.nameFr}, {order.commune}
                </dd>
                <dd className="text-eid-muted">
                  {order.deliveryType === "desk" ? t.deskPickup(order.stopDeskName) : order.address}
                </dd>
              </div>
            </dl>
          </section>
        </div>

        <div className="space-y-6">
          <section className={card}>
            <h2 className={cardTitle}>{t.orderItems}</h2>
            <ul className="mt-4 divide-y divide-eid-line">
              {order.items.map((i, n) => (
                <li key={n} className="flex items-start justify-between gap-3 py-3 first:pt-0">
                  <div className="min-w-0 text-sm">
                    <p className="font-bold text-eid-ink">{i.productName}</p>
                    <p className="text-xs text-eid-muted">{i.colorName} | {storedSizeLabel(i.sizeName, lang)} | {t.qty} : {i.quantity}</p>
                  </div>
                  <Price value={i.unitPrice * i.quantity} className="text-sm text-eid-green" />
                </li>
              ))}
            </ul>
            <dl className="mt-3 space-y-2 border-t border-eid-line pt-4 text-sm text-eid-muted">
              <div className="flex justify-between"><dt>{t.subtotal}</dt><dd><Price value={order.subtotal} className="text-sm text-eid-ink" /></dd></div>
              {order.discount > 0 && (
                <div className="flex justify-between text-ok">
                  <dt>{t.discount}</dt>
                  <dd dir="ltr" className="font-bold">− <Price value={order.discount} className="text-sm" /></dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt>{t.shipping}</dt>
                <dd>{order.deliveryFee === 0 ? <span className="font-bold text-ok">{t.free}</span> : <Price value={order.deliveryFee} className="text-sm text-eid-ink" />}</dd>
              </div>
              <div className="flex items-center justify-between border-t border-eid-line pt-3 font-bold text-eid-ink">
                <dt>{t.orderTotal}</dt><dd><Price value={order.total} className="text-2xl text-eid-green" /></dd>
              </div>
            </dl>
          </section>

          {coupon > 0 && (
            <section className="rounded-[24px] border-2 border-dashed border-eid-gold-deep/60 bg-eid-gold-soft/50 p-6">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-eid-gold-deep">🎁 {t.orderCouponTitle}</p>
              <p className="mt-2 font-display text-[34px] font-extrabold leading-none text-eid-green">
                {formatPriceSpaced(coupon)} <span className="text-lg">{lang === "ar" ? "دج" : "DA"}</span>
              </p>
              <p className="mt-3 text-sm leading-6 text-eid-ink">{t.orderCouponBody(coupon)}</p>
              <p className="mt-2 text-xs font-semibold text-eid-muted">{t.orderCouponNote}</p>
            </section>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <Link href="/store" className="inline-flex items-center gap-2 rounded-full bg-eid-green px-6 py-3 text-sm font-bold text-white hover:bg-eid-olive">
          {t.continueShopping}
          <span aria-hidden className="rtl:-scale-x-100">→</span>
        </Link>
        <a href={TELEGRAM_URL} target="_blank" rel="noopener noreferrer" className="inline-flex flex-col items-center rounded-full border-2 border-eid-green px-6 py-2 text-sm font-bold text-eid-green hover:bg-eid-green hover:text-white">
          {t.joinTelegram}
          <span className="text-[11px] font-medium opacity-80">{t.joinTelegramSub}</span>
        </a>
      </div>

      <PurchaseTracker order={order} />
    </div>
  );
}
