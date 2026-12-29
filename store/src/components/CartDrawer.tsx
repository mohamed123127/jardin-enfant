"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, createContext, useCallback, useContext, useEffect, useMemo, useState, useTransition, type ReactNode } from "react";
import { checkStock } from "@/app/actions";
import { FREE_DELIVERY_FROM } from "@/data/delivery";
import { useCart } from "@/lib/cart";
import { formatPrice, sizeLabel } from "@/lib/format";
import { useLang } from "@/lib/i18n";
import type { StockLine } from "@/lib/types";
import { CloudImage } from "./CloudImage";

const DrawerContext = createContext<{ open: () => void; close: () => void } | null>(null);

/** Opens and closes the cart side bar from anywhere (the header icon, the product page). */
export function useCartDrawer() {
  const ctx = useContext(DrawerContext);
  if (!ctx) throw new Error("useCartDrawer must be used inside CartDrawerProvider");
  return ctx;
}

export function CartDrawerProvider({ children }: { children: ReactNode }) {
  const [isOpen, setOpen] = useState(false);
  const open = useCallback(() => setOpen(true), []);
  const close = useCallback(() => setOpen(false), []);
  const value = useMemo(() => ({ open, close }), [open, close]);

  return (
    <DrawerContext value={value}>
      {children}
      {isOpen && (
        <Suspense>
          <OnRoute onClose={close} />
        </Suspense>
      )}
    </DrawerContext>
  );
}

/** Reads the address: the side bar closes when the page changes and never covers the cart or checkout page. */
function OnRoute({ onClose }: { onClose: () => void }) {
  const pathname = usePathname();
  const [first] = useState(pathname);
  useEffect(() => {
    if (pathname !== first) onClose();
  }, [pathname, first, onClose]);
  return pathname === "/cart" || pathname === "/checkout" ? null : <CartDrawer onClose={onClose} />;
}

function CartDrawer({ onClose }: { onClose: () => void }) {
  const { items, count, subtotal, setQuantity, remove } = useCart();
  const { lang, t } = useLang();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [problems, setProblems] = useState<StockLine[]>([]);
  const [error, setError] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  const proceed = () =>
    start(async () => {
      setError(false);
      const res = await checkStock(items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })));
      if (res.failed) return setError(true);
      if (res.ok) return router.push("/checkout");
      setProblems(res.items.filter((l) => !l.ok));
    });

  const left = FREE_DELIVERY_FROM - subtotal;
  const percent = Math.min(100, Math.round((subtotal / FREE_DELIVERY_FROM) * 100));

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={t.yourCart}>
      <button type="button" aria-label={t.drawerClose} onClick={onClose} className="absolute inset-0 bg-black/40" />
      <aside className="absolute inset-y-0 end-0 flex w-full max-w-[420px] flex-col bg-eid-cream shadow-2xl">
        <header className="flex items-center justify-between gap-2 border-b border-eid-line px-5 py-4">
          <h2 className="font-display text-xl font-extrabold text-eid-green">
            {t.yourCart} <span className="text-sm font-bold text-eid-muted">({count})</span>
          </h2>
          <div className="flex items-center gap-1">
            <Link href="/cart" onClick={onClose} aria-label={t.drawerExpand} title={t.drawerExpand} className="rounded-full p-2 text-eid-green hover:bg-eid-sand">
              <svg viewBox="0 0 24 24" className="h-5 w-5 rtl:-scale-x-100" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
              </svg>
            </Link>
            <button type="button" aria-label={t.drawerClose} title={t.drawerClose} onClick={onClose} className="rounded-full p-2 text-eid-green hover:bg-eid-sand">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
        </header>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
            <p className="font-semibold text-eid-muted">{t.emptyCart}</p>
            <Link href="/store" onClick={onClose} className="rounded-full bg-eid-gold px-6 py-3 text-sm font-extrabold text-eid-green">
              {t.continueShopping}
            </Link>
          </div>
        ) : (
          <ul className="flex-1 divide-y divide-eid-line overflow-y-auto px-5">
            {items.map((item) => {
              const problem = problems.find((p) => p.variantId === item.variantId);
              return (
                <li key={item.variantId} className="py-4">
                  <div className="flex gap-3">
                    <Link href={`/store/${item.productId}`} onClick={onClose} className="relative h-24 w-20 shrink-0 overflow-hidden rounded-xl bg-eid-sand">
                      {item.imagePath && <CloudImage path={item.imagePath} alt={item.name} fill sizes="80px" className="object-cover" />}
                    </Link>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <Link href={`/store/${item.productId}`} onClick={onClose} className="line-clamp-2 text-sm font-bold text-eid-ink">
                          {item.name}
                        </Link>
                        <button type="button" aria-label={t.remove} onClick={() => remove(item.variantId)} className="shrink-0 text-eid-muted hover:text-sale">
                          🗑
                        </button>
                      </div>
                      <p className="mt-1 text-[11px] text-eid-muted">
                        {lang === "ar" ? item.colorNameAr : item.colorNameFr} · {sizeLabel(item.size, lang)}
                      </p>
                      <div className="mt-2 flex items-center justify-between">
                        <div className="flex items-center rounded-lg border border-eid-line bg-white">
                          <button type="button" disabled={item.quantity <= 1} onClick={() => setQuantity(item.variantId, item.quantity - 1)} className="h-8 w-8 disabled:opacity-30">−</button>
                          <span className="w-7 text-center text-sm font-bold">{item.quantity}</span>
                          <button type="button" disabled={item.quantity >= item.maxStock} onClick={() => setQuantity(item.variantId, item.quantity + 1)} className="h-8 w-8 disabled:opacity-30">+</button>
                        </div>
                        <span className="price text-base font-extrabold text-eid-green">{formatPrice(item.price * item.quantity)} DA</span>
                      </div>
                    </div>
                  </div>
                  {problem && (
                    <p className="mt-2 rounded-lg bg-sale-soft px-3 py-2 text-xs font-semibold text-sale">
                      {t.stockOnly(problem.available)}
                      {problem.available > 0 && (
                        <button type="button" className="ms-2 underline" onClick={() => { setQuantity(item.variantId, problem.available); setProblems((p) => p.filter((x) => x !== problem)); }}>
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

        {items.length > 0 && (
          <footer className="space-y-3 border-t border-eid-line bg-white px-5 py-4">
            {(problems.length > 0 || error) && (
              <p className="rounded-lg bg-sale-soft px-3 py-2 text-xs font-semibold text-sale">{error ? t.stockError : t.stockProblem}</p>
            )}
            <div>
              <p className="text-[13px] font-bold text-eid-green">{left > 0 ? t.freeLeft(left) : t.drawerFreeReached}</p>
              <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-eid-sand" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full rounded-full bg-gradient-to-r from-eid-leaf to-eid-olive transition-all duration-500" style={{ width: `${percent}%` }} />
              </div>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-semibold text-eid-muted">{t.subtotal}</span>
              <span className="price text-xl font-extrabold text-eid-green">{formatPrice(subtotal)} DA</span>
            </div>
            <button type="button" onClick={proceed} disabled={pending} className="h-12 w-full rounded-xl bg-eid-gold text-sm font-extrabold text-eid-green shadow-md transition hover:bg-eid-gold-deep disabled:opacity-60">
              {pending ? t.checking : `${t.checkout} →`}
            </button>
          </footer>
        )}
      </aside>
    </div>
  );
}
