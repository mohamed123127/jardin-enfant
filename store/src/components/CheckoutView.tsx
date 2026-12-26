"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useReducer, useRef, useState, type FormEvent, type ReactNode } from "react";
import { checkCoupon, checkStock, getCommunes, getStopDesks, placeOrder, quoteCart, type CartQuote } from "@/app/actions";
import { useCart } from "@/lib/cart";
import {
  errorsFromPaths,
  formReducer,
  initialForm,
  modeAfterWilaya,
  validate,
  type FieldKey,
  type Remote,
} from "@/lib/checkout-form";
import { amountToFreeDelivery, deliveryFee, offeredModes } from "@/lib/delivery";
import { useLang } from "@/lib/i18n";
import { couponFor, fullPricePieces } from "@/lib/loyalty";
import { initiateCheckout } from "@/lib/metaPixel";
import type { DeliveryType, DeliveryWilaya } from "@/lib/types";
import { CheckoutSummary } from "./CheckoutSummary";
import { CouponField } from "./CouponField";
import { Price } from "./Price";

const field =
  "mt-1.5 h-12 w-full rounded-xl border border-black/10 bg-white px-4 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20 disabled:bg-neutral-50 disabled:text-neutral-400 aria-invalid:border-sale";
const heading = "text-sm font-extrabold uppercase tracking-wide text-brand";

function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <div data-invalid={error ? "" : undefined} className="text-xs font-bold text-neutral-700">
      <label className="block">
        {label} <span className="text-sale">*</span>
        {children}
      </label>
      {hint && !error && <p className="mt-1 text-[11px] font-medium text-neutral-400">{hint}</p>}
      {error && <p role="alert" className="mt-1 text-[11px] font-semibold text-sale">{error}</p>}
    </div>
  );
}

function GeoRetry({ remote, onRetry, t }: { remote: Remote<unknown>; onRetry: () => void; t: ReturnType<typeof useLang>["t"] }) {
  if (remote.status !== "error") return null;
  return (
    <p className="mt-1 text-[11px] font-semibold text-sale">
      {t.geoError}{" "}
      <button type="button" onClick={onRetry} className="underline">{t.retry}</button>
    </p>
  );
}

/** Milliseconds since `start` (0 gives the current time), outside render. */
const msSince = (start: number) => Date.now() - start;

export function CheckoutView({ wilayas, couponsEarning }: { wilayas: DeliveryWilaya[] | null; couponsEarning: boolean }) {
  const { items, count, subtotal, clear } = useCart();
  const { lang, t } = useLang();
  const router = useRouter();
  const [state, dispatch] = useReducer(formReducer, initialForm);
  const requestId = useRef<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const initiated = useRef(false);
  const inFlight = useRef(false);
  // Bot checks, see placeOrder: when the form opened, and a field people never see.
  const openedAt = useRef(0);
  const trapRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    openedAt.current = msSince(0);
  }, []);

  const stockKey = `${state.stockRound}|${items.map((i) => `${i.variantId}:${i.quantity}`).join(",")}`;
  useEffect(() => {
    if (items.length === 0) return;
    let current = true;
    checkStock(items.map((i) => ({ variantId: i.variantId, quantity: i.quantity }))).then((res) => {
      if (current) dispatch({ type: "stock", key: stockKey, result: res.failed ? "error" : res.ok ? "ok" : "problem" });
    });
    return () => {
      current = false;
    };
  }, [items, stockKey]);
  const stock = state.stock?.key === stockKey ? state.stock.result : "checking";

  useEffect(() => {
    if (initiated.current || items.length === 0) return;
    initiated.current = true;
    initiateCheckout(
      items.map((i) => ({ id: i.productId, price: i.price, quantity: i.quantity })),
      subtotal,
    );
  }, [items, subtotal]);

  useEffect(() => {
    if (state.errorRound === 0) return;
    const el = formRef.current?.querySelector<HTMLElement>("[data-invalid]");
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
    el?.querySelector<HTMLElement>("input, select, button")?.focus({ preventScroll: true });
  }, [state.errorRound]);

  // The offer discounts, from the backend, which charges the same prices. Until it answers the cart is at full price.
  const quoteKey = items.map((i) => `${i.variantId}:${i.quantity}`).join(",");
  const [quote, setQuote] = useState<{ key: string; value: CartQuote } | null>(null);
  useEffect(() => {
    if (items.length === 0) return;
    let current = true;
    quoteCart(items.map((i) => ({ variantId: i.variantId, quantity: i.quantity }))).then((value) => {
      if (current && value) setQuote({ key: quoteKey, value });
    });
    return () => {
      current = false;
    };
  }, [items, quoteKey]);
  const offers = quote?.key === quoteKey ? quote.value : null;
  const offerSavings = offers?.savings ?? 0;

  const wilaya = wilayas?.find((w) => w.id === state.wilayaId) ?? null;
  const modes = wilaya ? offeredModes(wilaya) : [];
  const couponValue = state.coupon.status === "applied" ? state.coupon.value : 0;
  // A coupon only pays for clothes: what it has above their price is lost.
  const afterOffers = subtotal - offerSavings;
  const discount = Math.min(couponValue, afterOffers);
  const paid = afterOffers - discount;
  const fee = wilaya && state.deliveryType ? deliveryFee(paid, wilaya, state.deliveryType) : null;
  // An order that uses a coupon earns none.
  // A piece discounted by an offer counts as a promo piece, like the backend does.
  const pieces = couponValue
    ? 0
    : fullPricePieces(offers ? offers.lines.map((l) => ({ price: l.unitPrice, oldPrice: l.oldPrice, quantity: l.quantity })) : items);
  const totals = {
    subtotal,
    offerSavings,
    discount,
    fee,
    total: paid + (fee ?? 0),
    amountToFree: amountToFreeDelivery(paid),
    // A zero coupon hides the whole teaser in the summary.
    coupon: couponsEarning ? couponFor(pieces) : 0,
    nextCoupon: couponFor(pieces + 1),
  };

  const applyCoupon = () => {
    const code = state.couponInput.trim().toUpperCase();
    if (!code || state.coupon.status === "checking") return;
    dispatch({ type: "checkingCoupon", code });
    checkCoupon(code)
      .catch(() => ({ ok: false, reason: "unreachable" }) as const)
      .then((result) => dispatch({ type: "couponChecked", code, result }));
  };

  const loadCommunes = (id: number) =>
    getCommunes(id).then((r) => dispatch({ type: "communes", wilayaId: id, data: r.ok ? r.data : null }));
  const loadStopDesks = (id: number) =>
    getStopDesks(id).then((r) => dispatch({ type: "stopDesks", wilayaId: id, data: r.ok ? r.data : null }));

  const pickWilaya = (id: number) => {
    const next = wilayas?.find((w) => w.id === id);
    if (!next || next.id === state.wilayaId) return;
    dispatch({ type: "pickWilaya", wilaya: next });
    loadCommunes(next.id);
    if (modeAfterWilaya(next, state.deliveryType) === "desk") loadStopDesks(next.id);
  };

  const pickMode = (mode: DeliveryType) => {
    dispatch({ type: "pickMode", mode });
    if (mode === "desk" && wilaya && state.stopDesks.status === "idle") loadStopDesks(wilaya.id);
  };

  const retry = (what: "communes" | "stopDesks") => {
    if (!wilaya) return;
    dispatch({ type: "geoLoading", what });
    if (what === "communes") loadCommunes(wilaya.id);
    else loadStopDesks(wilaya.id);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (inFlight.current || state.submit.status === "done" || state.coupon.status === "checking") return;
    const errors = validate(state);
    if (Object.keys(errors).length > 0 || !wilaya || !state.deliveryType) {
      dispatch({ type: "invalid", errors });
      return;
    }
    // A typed code that is not applied would be silently lost.
    if (state.couponInput.trim() && state.coupon.status !== "applied") {
      dispatch(state.coupon.status === "rejected" ? { type: "invalid", errors } : { type: "unappliedCoupon" });
      return;
    }

    inFlight.current = true;
    dispatch({ type: "submitting" });
    requestId.current ??= crypto.randomUUID();
    let result;
    try {
      result = await placeOrder({
        requestId: requestId.current,
        customerName: state.customerName,
        phone: state.phone,
        wilayaId: wilaya.id,
        deliveryType: state.deliveryType,
        commune: state.commune,
        address: state.address,
        stopDeskId: state.stopDeskId,
        note: state.note,
        couponCode: state.coupon.status === "applied" ? state.coupon.code : undefined,
        items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
        bot: { trap: trapRef.current?.value ?? "", elapsedMs: msSince(openedAt.current) },
      });
    } catch {
      inFlight.current = false;
      dispatch({ type: "failed", reason: "network" });
      return;
    }
    inFlight.current = false;

    if (result.ok) {
      requestId.current = null;
      dispatch({ type: "done" });
      clear();
      router.replace(`/commande/${result.publicId}`);
    } else if (result.reason === "stock") {
      dispatch({ type: "failed", reason: "stock" });
      dispatch({ type: "recheckStock" });
    } else if (result.reason === "limit") {
      dispatch({ type: "failed", reason: "limit" });
    } else if (result.reason === "invalid" && result.paths.includes("couponCode")) {
      // Used or expired since it was applied.
      dispatch({ type: "failed", reason: "coupon" });
    } else if (result.reason === "invalid") {
      dispatch({ type: "failed", reason: "invalid", errors: errorsFromPaths(result.paths) });
    } else {
      dispatch({ type: "failed", reason: "server" });
    }
  };

  const err = (key: FieldKey) => (state.errors[key] ? t.fieldErrors[key] : undefined);
  const busy = state.submit.status === "submitting" || state.submit.status === "done";
  const label = (w: DeliveryWilaya) => `${w.id} - ${lang === "ar" ? w.nameAr : w.nameFr}`;

  const header = (
    <>
      <nav className="text-xs text-neutral-500">
        <Link href="/store" className="hover:text-brand">{t.home}</Link> / <Link href="/cart" className="hover:text-brand">{t.yourCart}</Link> /{" "}
        <span className="font-semibold text-foreground">{t.finalize}</span>
      </nav>
      <h1 className="mt-4 text-4xl font-extrabold tracking-tight">{t.finalize}</h1>
    </>
  );

  if (state.submit.status === "done") {
    return (
      <>
        {header}
        <p className="py-24 text-center text-lg font-semibold text-neutral-500">{t.redirecting}</p>
      </>
    );
  }

  if (items.length === 0) {
    return (
      <>
        {header}
        <div className="py-20 text-center">
          <p className="text-lg font-semibold text-neutral-500">{t.emptyCart}</p>
          <Link href="/store" className="mt-6 inline-block rounded-xl bg-brand px-6 py-3 text-sm font-bold text-white">{t.continueShopping}</Link>
        </div>
      </>
    );
  }

  if (!wilayas || wilayas.length === 0) {
    return (
      <>
        {header}
        <div className="py-20 text-center">
          <p className="text-lg font-semibold text-neutral-500">{wilayas ? t.noDelivery : t.checkoutLoadError}</p>
          {!wilayas && (
            <button type="button" onClick={() => router.refresh()} className="mt-6 rounded-xl bg-brand px-6 py-3 text-sm font-bold text-white">{t.retry}</button>
          )}
        </div>
      </>
    );
  }

  const failed = state.submit.status === "failed" ? state.submit.reason : null;
  const { communes, stopDesks } = state;

  return (
    <>
      {header}
      <p className="mt-2 text-sm font-semibold text-neutral-500">{t.checkoutSub}</p>

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <form ref={formRef} onSubmit={submit} noValidate className="rounded-[28px] bg-white p-6 shadow-md ring-1 ring-black/5 sm:p-8">
          {/* Honeypot: hidden from people and screen readers, filled in by form bots. */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
            <label>
              Website
              <input ref={trapRef} type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
            </label>
          </div>
          <h2 className={heading}>👤 {t.stepContact}</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label={t.fullName} error={err("customerName")}>
              <input
                className={field}
                value={state.customerName}
                onChange={(e) => dispatch({ type: "edit", field: "customerName", value: e.target.value })}
                aria-invalid={!!state.errors.customerName}
                placeholder={t.fullNamePh}
                autoComplete="name"
                maxLength={60}
              />
            </Field>
            <Field label={t.phone} error={err("phone")} hint={t.phoneHelp}>
              <input
                className={field}
                value={state.phone}
                onChange={(e) => dispatch({ type: "edit", field: "phone", value: e.target.value })}
                aria-invalid={!!state.errors.phone}
                placeholder="0550 12 34 56"
                inputMode="tel"
                autoComplete="tel"
                dir="ltr"
              />
            </Field>
          </div>

          <h2 className={`${heading} mt-8 border-t border-black/5 pt-8`}>🚚 {t.stepDelivery}</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label={t.wilaya} error={err("wilaya")}>
              <select
                className={field}
                value={state.wilayaId ?? ""}
                onChange={(e) => pickWilaya(Number(e.target.value))}
                aria-invalid={!!state.errors.wilaya}
                autoComplete="address-level1"
              >
                <option value="" disabled>{t.wilayaPh}</option>
                {wilayas.map((w) => <option key={w.id} value={w.id}>{label(w)}</option>)}
              </select>
            </Field>
            <div>
              <Field label={t.commune} error={err("commune")}>
                <select
                  className={field}
                  value={state.commune}
                  disabled={!wilaya || communes.status !== "ready"}
                  onChange={(e) => dispatch({ type: "edit", field: "commune", value: e.target.value })}
                  aria-invalid={!!state.errors.commune}
                  autoComplete="address-level2"
                >
                  <option value="" disabled>
                    {!wilaya ? t.pickWilayaFirst : communes.status === "loading" ? t.loadingList : t.communePh}
                  </option>
                  {communes.status === "ready" && communes.data.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
                </select>
              </Field>
              <GeoRetry remote={communes} onRetry={() => retry("communes")} t={t} />
            </div>
          </div>

          <div data-invalid={state.errors.deliveryType ? "" : undefined} className="mt-4">
            <p className="text-xs font-bold text-neutral-700">{t.modeLabel} <span className="text-sale">*</span></p>
            {!wilaya ? (
              <p className="mt-2 rounded-xl bg-neutral-50 px-4 py-3 text-xs font-semibold text-neutral-400">{t.pickWilayaFirst}</p>
            ) : (
              <div className="mt-2 grid gap-4 sm:grid-cols-2">
                {modes.map((mode) => {
                  const modeFee = deliveryFee(paid, wilaya, mode) ?? 0;
                  const selected = state.deliveryType === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => pickMode(mode)}
                      className={`rounded-2xl border-2 p-4 text-start transition ${selected ? "border-brand bg-brand-soft" : "border-black/10 hover:border-black/20"}`}
                    >
                      <span className="flex items-center justify-between gap-2 text-sm font-bold">
                        {mode === "home" ? t.homeDelivery : t.stopDesk}
                        {modeFee === 0 ? <span className="text-ok">{t.free}</span> : <Price value={modeFee} className="text-sm text-brand-dark" />}
                      </span>
                      <span className="mt-1 block text-xs text-neutral-500">{mode === "home" ? t.homeDeliverySub : t.stopDeskSub}</span>
                    </button>
                  );
                })}
              </div>
            )}
            {err("deliveryType") && <p role="alert" className="mt-1 text-[11px] font-semibold text-sale">{err("deliveryType")}</p>}
          </div>

          {state.deliveryType === "home" && (
            <div className="mt-4">
              <Field label={t.address} error={err("address")}>
                <input
                  className={field}
                  value={state.address}
                  onChange={(e) => dispatch({ type: "edit", field: "address", value: e.target.value })}
                  aria-invalid={!!state.errors.address}
                  placeholder={t.addressPh}
                  autoComplete="street-address"
                  maxLength={100}
                />
              </Field>
            </div>
          )}

          {state.deliveryType === "desk" && (
            <div className="mt-4">
              {stopDesks.status === "loading" && <p className="mb-2 text-xs font-semibold text-neutral-400">{t.loadingList}</p>}
              <GeoRetry remote={stopDesks} onRetry={() => retry("stopDesks")} t={t} />
              {stopDesks.status === "ready" && (
                <Field label={t.deskLabel} error={err("stopDesk")}>
                  <select
                    className={field}
                    value={state.stopDeskId ?? ""}
                    onChange={(e) => dispatch({ type: "edit", field: "stopDeskId", value: e.target.value })}
                    aria-invalid={!!state.errors.stopDesk}
                  >
                    <option value="" disabled>{t.deskLabel}</option>
                    {stopDesks.data.map((d) => (
                      <option key={d.id} value={d.id}>{d.address ? `${d.name} — ${d.address}` : d.name}</option>
                    ))}
                  </select>
                </Field>
              )}
              {stopDesks.status !== "ready" && err("stopDesk") && (
                <p role="alert" className="mt-1 text-[11px] font-semibold text-sale">{err("stopDesk")}</p>
              )}
            </div>
          )}

          <h2 className={`${heading} mt-8 border-t border-black/5 pt-8 !text-neutral-500`}>📝 {t.stepNote} <span className="font-medium normal-case">({t.optional})</span></h2>
          <textarea
            rows={3}
            value={state.note}
            onChange={(e) => dispatch({ type: "edit", field: "note", value: e.target.value })}
            placeholder={t.notesPh}
            maxLength={500}
            className="mt-4 w-full rounded-xl border border-black/10 p-4 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          />

          <CouponField
            input={state.couponInput}
            coupon={state.coupon}
            subtotal={afterOffers}
            onType={(value) => dispatch({ type: "typeCoupon", value })}
            onApply={applyCoupon}
            onRemove={() => dispatch({ type: "removeCoupon" })}
            t={t}
          />

          {failed && (
            <p role="alert" className="mt-6 rounded-xl bg-sale-soft px-4 py-3 text-sm font-semibold text-sale">
              {t.orderFailed[failed]}
              {failed === "stock" && <> <Link href="/cart" className="underline">{t.editCart}</Link></>}
            </p>
          )}

          <button
            type="submit"
            disabled={busy || stock === "problem" || state.coupon.status === "checking"}
            className="mt-6 h-14 w-full rounded-xl bg-gradient-to-r from-brand to-sale font-bold text-white shadow-lg shadow-brand/30 transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {state.submit.status === "submitting" ? t.submitting : t.submitOrder}
          </button>
          <p className="mt-2 text-center text-xs text-neutral-400">{t.cashNote}</p>
        </form>

        <CheckoutSummary items={items} count={count} totals={totals} stock={stock} lang={lang} t={t} />
      </div>
    </>
  );
}
