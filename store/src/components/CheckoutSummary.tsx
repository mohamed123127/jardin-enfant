import Link from "next/link";
import type { CartItem } from "@/lib/cart";
import { sizeLabel } from "@/lib/format";
import type { useLang } from "@/lib/i18n";
import { CloudImage } from "./CloudImage";
import { Price } from "./Price";

export interface Totals {
  subtotal: number;
  /** What offers took off the cart. */
  offerSavings: number;
  discount: number;
  /** Null until a wilaya and a delivery mode are chosen. */
  fee: number | null;
  total: number;
  amountToFree: number;
  coupon: number;
  nextCoupon: number;
}

type Props = {
  items: CartItem[];
  count: number;
  totals: Totals;
  stock: "checking" | "ok" | "problem" | "error";
} & Pick<ReturnType<typeof useLang>, "lang" | "t">;

export function CheckoutSummary({ items, count, totals, stock, lang, t }: Props) {
  const { subtotal, offerSavings, discount, fee, total, amountToFree, coupon, nextCoupon } = totals;
  return (
    <aside className="space-y-4 lg:sticky lg:top-24">
      <div className="rounded-[28px] bg-white p-6 shadow-md ring-1 ring-black/5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold">{t.orderSummary}</h2>
          <span className="rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-brand-dark">{t.itemsCount(count)}</span>
        </div>
        <ul className="mt-5 space-y-4">
          {items.map((i) => (
            <li key={i.variantId} className="flex gap-3">
              <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-neutral-100">
                {i.imagePath && <CloudImage path={i.imagePath} alt={i.name} fill sizes="64px" className="object-cover" />}
              </div>
              <div className="min-w-0 flex-1 text-xs">
                <p className="truncate text-sm font-bold">{i.name}</p>
                <p className="text-neutral-400">{lang === "ar" ? i.colorNameAr : i.colorNameFr} | {sizeLabel(i.size, lang)}</p>
                <p className="font-bold">{t.qty} : {i.quantity}</p>
              </div>
              <Price value={i.price * i.quantity} className="text-sm text-brand-dark" />
            </li>
          ))}
        </ul>
        <dl className="mt-5 space-y-2 border-t border-black/5 pt-4 text-sm text-neutral-600">
          <div className="flex justify-between"><dt>{t.subtotal}</dt><dd><Price value={subtotal} className="text-sm text-foreground" /></dd></div>
          {offerSavings > 0 && (
            <div className="flex justify-between text-ok">
              <dt>{t.offerDiscount}</dt>
              <dd dir="ltr" className="font-bold">− <Price value={offerSavings} className="text-sm" /></dd>
            </div>
          )}
          {discount > 0 && (
            <div className="flex justify-between text-ok">
              <dt>{t.discount}</dt>
              <dd dir="ltr" className="font-bold">− <Price value={discount} className="text-sm" /></dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt>{t.shipping}</dt>
            <dd>
              {fee == null ? (
                <span className="text-xs font-semibold text-neutral-400">{t.shippingPending}</span>
              ) : fee === 0 ? (
                <span className="text-sm font-bold text-ok">{t.free}</span>
              ) : (
                <Price value={fee} className="text-sm text-foreground" />
              )}
            </dd>
          </div>
          <div className="flex items-center justify-between border-t border-black/5 pt-3 text-base font-bold text-foreground">
            <dt>{t.total}</dt><dd><Price value={total} className="text-2xl text-brand-dark" /></dd>
          </div>
        </dl>
        <p className="mt-3 text-xs font-semibold text-neutral-500">
          {amountToFree > 0 ? t.freeLeft(amountToFree) : t.freeReached}
        </p>
        {items.length > 0 && stock !== "checking" && (
          <p className={`mt-4 rounded-xl px-4 py-2 text-xs font-semibold ${stock === "ok" ? "bg-green-50 text-ok" : "bg-sale-soft text-sale"}`}>
            {stock === "ok" ? `✓ ${t.stockOk}` : stock === "error" ? t.stockError : <>{t.stockProblem} <Link href="/cart" className="underline">{t.yourCart}</Link></>}
          </p>
        )}
      </div>

      {coupon > 0 && (
        <div className="rounded-[28px] border border-eid-gold/50 bg-eid-gold-soft/40 p-5">
          <p className="text-sm font-bold text-eid-green">🎁 {t.couponTitle(coupon)}</p>
          <p className="mt-2 text-xs leading-5 text-eid-ink">{t.couponBody(coupon)}</p>
          <p className="mt-2 text-xs font-bold text-eid-gold-deep">{t.couponUpsell(nextCoupon)}</p>
        </div>
      )}

      <div className="rounded-[28px] border border-brand/30 bg-brand-soft p-5">
        <p className="text-sm font-bold text-brand-dark">🛡 {t.secureTitle}</p>
        <p className="mt-2 text-xs leading-5 text-neutral-500">{t.secureText}</p>
      </div>
    </aside>
  );
}
