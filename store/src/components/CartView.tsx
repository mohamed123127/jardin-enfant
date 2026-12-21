"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { checkStock } from "@/app/actions";
import { useCart } from "@/lib/cart";
import { discountPercent, formatPrice, sizeLabel } from "@/lib/format";
import { useLang } from "@/lib/i18n";
import type { StockLine } from "@/lib/types";
import { CloudImage } from "./CloudImage";
import { Price } from "./Price";

export function CartView() {
  const { items, count, setQuantity, remove } = useCart();
  const { lang, t } = useLang();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [problems, setProblems] = useState<StockLine[]>([]);
  const [error, setError] = useState(false);

  const proceed = () =>
    start(async () => {
      setError(false);
      const res = await checkStock(items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })));
      if (res.failed) return setError(true);
      if (res.ok) return router.push("/checkout");
      setProblems(res.items.filter((l) => !l.ok));
    });

  const problemOf = (id: number) => problems.find((p) => p.variantId === id);

  return (
    <>
      <nav className="text-xs text-neutral-500">
        <Link href="/store" className="hover:text-brand">{t.home}</Link> / <span className="font-semibold text-foreground">{t.yourCart}</span>
      </nav>
      <h1 className="mt-4 text-4xl font-extrabold tracking-tight">{t.yourCart}</h1>
      <p className="mt-2 text-sm font-semibold text-neutral-500">{t.articlesInCart(count)}</p>

      <div className="mt-8 rounded-[28px] bg-white shadow-md ring-1 ring-black/5">
        {items.length === 0 ? (
          <p className="p-10 text-center font-semibold text-neutral-500">{t.emptyCart}</p>
        ) : (
          <ul className="divide-y divide-black/5">
            {items.map((item) => {
              const discount = discountPercent(item.price, item.oldPrice);
              const problem = problemOf(item.variantId);
              return (
                <li key={item.variantId} className="p-6">
                  <div className="flex flex-wrap items-center gap-5">
                    <Link href={`/store/${item.productId}`} className="relative h-28 w-28 shrink-0 overflow-hidden rounded-2xl bg-neutral-100">
                      {item.imagePath && <CloudImage path={item.imagePath} alt={item.name} fill sizes="112px" className="object-cover" />}
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link href={`/store/${item.productId}`} className="text-lg font-bold hover:text-brand">{item.name}</Link>
                      <p className="mt-1 text-xs text-neutral-400">
                        {t.color} : <b className="text-neutral-700">{lang === "ar" ? item.colorNameAr : item.colorNameFr}</b> | {t.size} : <b className="text-neutral-700">{sizeLabel(item.size, lang)}</b>
                      </p>
                    </div>
                    <div className="flex items-center rounded-xl border border-black/10">
                      <button type="button" disabled={item.quantity <= 1} onClick={() => setQuantity(item.variantId, item.quantity - 1)} className="h-10 w-10 disabled:opacity-30">−</button>
                      <span className="w-8 text-center font-bold">{item.quantity}</span>
                      <button type="button" disabled={item.quantity >= item.maxStock} onClick={() => setQuantity(item.variantId, item.quantity + 1)} className="h-10 w-10 disabled:opacity-30">+</button>
                    </div>
                    <div className="min-w-24 text-end">
                      <div className="flex items-center justify-end gap-2">
                        {item.oldPrice && <span className="price text-xs text-neutral-400 line-through">{formatPrice(item.oldPrice)} DA</span>}
                        {discount > 0 && <span className="rounded bg-sale px-1.5 py-0.5 text-[10px] font-bold text-white">-{discount}%</span>}
                      </div>
                      <Price value={item.price * item.quantity} className="text-2xl text-brand-dark" />
                    </div>
                    <button type="button" aria-label={t.remove} onClick={() => remove(item.variantId)} className="text-neutral-400 hover:text-sale">🗑</button>
                  </div>
                  {problem && (
                    <p className="mt-3 rounded-xl bg-sale-soft px-4 py-2 text-sm font-semibold text-sale">
                      {t.stockOnly(problem.available)}
                      {problem.available > 0 && (
                        <button type="button" className="ms-3 underline" onClick={() => { setQuantity(item.variantId, problem.available); setProblems((p) => p.filter((x) => x !== problem)); }}>
                          {t.stockFixed}
                        </button>
                      )}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {(problems.length > 0 || error) && (
          <p className="mx-6 mb-2 rounded-xl bg-sale-soft px-4 py-3 text-sm font-semibold text-sale">
            {error ? t.stockError : t.stockProblem}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-black/5 p-6">
          <Link href="/store" className="rounded-xl bg-neutral-100 px-5 py-3.5 text-sm font-bold hover:bg-neutral-200">
            ← {t.continueShopping}
          </Link>
          {items.length > 0 && (
            <button
              type="button"
              onClick={proceed}
              disabled={pending}
              className="rounded-xl bg-gradient-to-r from-brand to-sale px-8 py-3.5 text-sm font-bold text-white shadow-lg shadow-brand/30 transition hover:opacity-90 disabled:opacity-60"
            >
              {pending ? t.checking : `🛒 ${t.checkout} →`}
            </button>
          )}
        </div>
      </div>
    </>
  );
}
