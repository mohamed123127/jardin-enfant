"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useCart } from "@/lib/cart";
import { useCartDrawer } from "./CartDrawer";
import { discountPercent, formatPrice, sizeLabel } from "@/lib/format";
import { useLang } from "@/lib/i18n";
import { addToCart as trackAddToCart, viewContent } from "@/lib/metaPixel";
import { measuresFor } from "@/lib/sizeguide";
import type { Color, ProductDetail } from "@/lib/types";
import { CloudImage } from "./CloudImage";
import { OffersCarousel } from "./OffersCarousel";

export function ProductView({ product, isDress = false }: { product: ProductDetail; isDress?: boolean }) {
  const { lang, t } = useLang();
  const cart = useCart();
  const drawer = useCartDrawer();
  const router = useRouter();

  const colors = useMemo(() => {
    const map = new Map<number, Color>();
    product.variants.forEach((v) => map.set(v.color.id, v.color));
    return [...map.values()];
  }, [product.variants]);
  const sizes = useMemo(() => {
    const map = new Map(product.variants.map((v) => [v.size.id, v.size]));
    return [...map.values()].sort((a, b) => a.order - b.order);
  }, [product.variants]);

  const measurementOf = useMemo(() => new Map(product.measurements.map((m) => [m.sizeId, m])), [product.measurements]);
  // A dress shows chest width, sleeve and dress length, in this order.
  const measureColumns = (
    isDress
      ? ([
          ["chestWidth", t.chestWidth],
          ["sleeveLength", t.dressSleeveLength],
          ["shirtLength", t.dressLength],
        ] as const)
      : ([
          ["shirtLength", t.shirtLength],
          ["sleeveLength", t.sleeveLength],
          ["pantsLength", t.pantsLength],
        ] as const)
  ).filter(([key]) => product.measurements.some((m) => m[key] != null));

  const firstAvailable = product.variants.find((v) => v.stock > 0);
  const [colorId, setColorId] = useState<number | null>(
    firstAvailable?.color.id ?? colors[0]?.id ?? null,
  );
  /** The first size in stock for a color (smallest first), so a size is always selected. */
  const firstSizeOf = (cId: number | null) =>
    sizes.find((sz) => product.variants.some((v) => v.color.id === cId && v.size.id === sz.id && v.stock > 0))?.id ?? null;
  const [sizeId, setSizeId] = useState<number | null>(() => firstSizeOf(colorId));
  const selectedMeasure = sizeId != null ? measurementOf.get(sizeId) : undefined;
  const selectedMeasures = measureColumns.flatMap(([key, label]) => {
    const value = selectedMeasure?.[key];
    return value != null ? [[key, label, value] as const] : [];
  });
  const [quantity, setQuantity] = useState(1);
  const [slide, setSlide] = useState(0);
  const [open, setOpen] = useState(false);

  const viewed = useRef<number | null>(null);
  useEffect(() => {
    if (viewed.current === product.id) return;
    viewed.current = product.id;
    viewContent({ id: product.id, name: product.name, price: product.sellingPrice });
  }, [product.id, product.name, product.sellingPrice]);

  const gallery = product.images;
  const firstOfColor = (id: number | null) => {
    const i = gallery.findIndex((img) => id != null && img.colorId === id);
    return i < 0 ? 0 : i;
  };
  const color = colors.find((c) => c.id === colorId) ?? null;
  const variantOf = (sId: number) =>
    product.variants.find((v) => v.color.id === colorId && v.size.id === sId);
  const selected = sizeId != null ? variantOf(sizeId) : undefined;

  const inCart = selected ? cart.quantityOf(selected.id) : 0;
  const remaining = selected ? Math.max(0, selected.stock - inCart) : 0;
  const colorHasStock = product.variants.some((v) => v.color.id === colorId && v.stock > 0);
  const discount = discountPercent(product.sellingPrice, product.oldPrice);
  const colorName = (c: Color) => (lang === "ar" ? c.nameAr : c.nameFr);

  const pickColor = (id: number) => {
    setColorId(id);
    setSlide(firstOfColor(id));
    setQuantity(1);
    // Keep the size only if it exists in this color with stock.
    const keep = product.variants.find((v) => v.color.id === id && v.size.id === sizeId && v.stock > 0);
    if (!keep) setSizeId(firstSizeOf(id));
  };

  const canBuy = selected != null && remaining > 0;
  const qty = Math.min(Math.max(quantity, 1), Math.max(remaining, 1));

  const addToCart = () => {
    if (!selected || !canBuy) return false;
    cart.add(
      {
        variantId: selected.id,
        productId: product.id,
        name: product.name,
        imagePath: (gallery[firstOfColor(colorId)] ?? gallery[0])?.path ?? null,
        colorNameFr: selected.color.nameFr,
        colorNameAr: selected.color.nameAr,
        size: { name: selected.size.name, maxName: selected.size.maxName, unitName: selected.size.unitName },
        price: product.sellingPrice,
        oldPrice: product.oldPrice,
        maxStock: selected.stock,
      },
      qty,
    );
    trackAddToCart({ id: product.id, name: product.name, price: product.sellingPrice, quantity: qty });
    setQuantity(1);
    return true;
  };

  const current = gallery[slide] ?? gallery[0];
  const go = (d: number) => setSlide((s) => (s + d + gallery.length) % gallery.length);

  return (
    <div className="grid gap-8 lg:grid-cols-[96px_minmax(0,1fr)_minmax(0,1fr)] lg:gap-8">
      {/* Thumbnails */}
      <div className="order-2 flex gap-3 overflow-x-auto lg:order-1 lg:flex-col lg:overflow-visible">
        {gallery.map((img, i) => (
          <button
            key={img.id}
            type="button"
            onClick={() => setSlide(i)}
            className={`relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl bg-white ring-2 transition ${i === slide ? "ring-brand" : "ring-transparent opacity-80 hover:opacity-100"}`}
          >
            <CloudImage path={img.path} alt="" fill sizes="96px" className="object-cover" />
          </button>
        ))}
      </div>

      {/* Main image */}
      <div className="order-1 lg:order-2">
        <div className="relative aspect-square overflow-hidden rounded-[28px] bg-white shadow-md ring-1 ring-black/5">
          {gallery.length > 0 ? (
            gallery.map((img, i) => (
              <CloudImage
                key={img.id}
                path={img.path}
                alt={i === slide ? product.name : ""}
                fill
                priority={i === 0}
                fetchPriority={i === 0 ? "high" : "auto"}
                sizes="(min-width: 1024px) 40vw, 100vw"
                className={`object-cover transition-opacity duration-200 ${i === slide ? "opacity-100" : "pointer-events-none opacity-0"}`}
              />
            ))
          ) : (
            <div className="flex h-full items-center justify-center text-6xl">🧸</div>
          )}
          {discount > 0 && (
            <span className="absolute start-4 top-4 rounded-full bg-sale px-3 py-1 text-sm font-bold text-white">-{discount}%</span>
          )}
          {gallery.length > 1 && (
            <>
              <button type="button" aria-label="Précédent" onClick={() => go(-1)} className="absolute start-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow hover:bg-white">‹</button>
              <button type="button" aria-label="Suivant" onClick={() => go(1)} className="absolute end-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow hover:bg-white">›</button>
              <span className="absolute bottom-3 end-3 rounded-full bg-black/70 px-3 py-1 text-xs font-bold text-white">
                {slide + 1}/{gallery.length}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Details */}
      <div className="order-3">
        <p className="text-xs font-bold uppercase tracking-wider text-brand">{t.brand}</p>
        <h1 className="mt-2 text-4xl font-extrabold tracking-tight">{product.name}</h1>

        {!colorHasStock && (
          <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-sale-soft px-4 py-2 text-sm font-bold text-sale">
            ⓘ {t.outOfStock}
          </p>
        )}
        {inCart > 0 && (
          <p className="mt-3 text-sm font-semibold text-sale">
            {inCart} {t.alreadyInCart}
          </p>
        )}

        <div className="mt-6 flex items-end justify-between">
          <div>
            {product.oldPrice && (
              <p className="price text-sm text-neutral-400 line-through">{formatPrice(product.oldPrice)}.00 DA</p>
            )}
            <p className="price text-5xl font-extrabold text-brand-dark">
              {formatPrice(product.sellingPrice)}.00 <span className="text-lg">DA</span>
            </p>
          </div>
          {discount > 0 && <span className="rounded-full bg-sale-soft px-3 py-1 text-sm font-bold text-sale">-{discount}%</span>}
        </div>

        {colors.length > 0 && (
          <section className="mt-8">
            <p className="font-bold">
              {t.color} : <span className="font-normal">{color ? colorName(color) : ""}</span>
            </p>
            <div className="mt-3 flex flex-wrap gap-3">
              {colors.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => pickColor(c.id)}
                  className={`flex items-center gap-2 rounded-xl border-2 bg-white px-4 py-2.5 text-sm font-bold transition ${c.id === colorId ? "border-brand text-brand-dark" : "border-black/5 hover:border-black/20"}`}
                >
                  <span className="h-4 w-4 rounded-full ring-1 ring-black/20" style={{ background: c.hex }} />
                  {colorName(c)}
                </button>
              ))}
            </div>
          </section>
        )}

        <section className="mt-6">
          <div className="flex items-center justify-between">
            <p className="font-bold">{t.size} :</p>
            <button type="button" onClick={() => setOpen(true)} className="text-sm font-semibold text-brand underline-offset-2 hover:underline">
              📏 {t.sizeGuide}
            </button>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-5">
            {sizes.map((s) => {
              const v = variantOf(s.id);
              const out = !v || v.stock === 0;
              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={out}
                  onClick={() => {
                    setSizeId(s.id);
                    setQuantity(1);
                  }}
                  className={`flex min-h-[64px] flex-col items-center justify-center rounded-xl border-2 px-2 py-2 text-center text-sm font-bold transition ${
                    out
                      ? "cursor-not-allowed border-dashed border-sale/30 bg-sale-soft/40 text-neutral-400"
                      : s.id === sizeId
                        ? "border-brand bg-brand-soft text-brand-dark"
                        : "border-black/5 bg-white hover:border-black/20"
                  }`}
                >
                  {sizeLabel(s, lang)}
                  {out && <span className="text-[10px] font-semibold text-sale">{t.soldOut}</span>}
                </button>
              );
            })}
          </div>
          {selectedMeasures.length > 0 && (
            <div className="mt-3 flex flex-col items-stretch gap-4 rounded-xl bg-white p-4 sm:flex-row sm:items-center sm:justify-between text-sm ring-1 ring-black/5">
              <dl className="min-w-0 space-y-2">
                {selectedMeasures.map(([key, label, value]) => (
                  <div key={key} className="flex flex-wrap gap-x-1.5">
                    <dt className="text-neutral-500">{label} :</dt>
                    <dd className="font-bold">{value}</dd>
                  </div>
                ))}
              </dl>
              <Image src={isDress ? "/measurements-dress.jpg" : "/measurements.jpg"} alt="" width={400} height={400} sizes="(max-width: 639px) 100vw, 400px" className="h-auto w-full rounded-lg bg-white sm:relative sm:h-24 sm:w-24 sm:object-contain sm:shrink-0 sm:origin-top-right sm:cursor-zoom-in sm:transition-transform sm:duration-200 sm:hover:z-20 sm:hover:scale-[4] sm:hover:shadow-xl sm:hover:ring-1 sm:hover:ring-black/10 sm:rtl:origin-top-left" />
            </div>
          )}
          {selectedMeasures.length > 0 && <SizeAlert text={t.sizeCompareAlert} className="mt-3" />}
        </section>

        <div className="mt-6 flex items-center gap-4">
          <p className="font-bold">{t.quantity} :</p>
          <div className="flex items-center rounded-xl border border-black/10 bg-white">
            <button type="button" disabled={!canBuy || qty <= 1} onClick={() => setQuantity(qty - 1)} className="h-11 w-11 text-lg disabled:opacity-30">−</button>
            <span className="w-10 text-center font-bold">{canBuy ? qty : 0}</span>
            <button type="button" disabled={!canBuy || qty >= remaining} onClick={() => setQuantity(qty + 1)} className="h-11 w-11 text-lg disabled:opacity-30">+</button>
          </div>
          <button
            type="button"
            disabled={!canBuy}
            onClick={() => addToCart() && drawer.open()}
            className="h-12 flex-1 rounded-xl bg-brand font-bold text-white shadow-md shadow-brand/30 transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-400 disabled:shadow-none"
          >
            {sizeId != null && !canBuy ? `ⓘ ${t.soldOut}` : t.addToCart}
          </button>
        </div>
        <button
          type="button"
          disabled={!canBuy}
          onClick={() => addToCart() && router.push("/checkout")}
          className="mt-3 h-12 w-full rounded-xl border-2 border-foreground bg-foreground font-bold text-white transition hover:bg-black disabled:cursor-not-allowed disabled:border-neutral-200 disabled:bg-neutral-100 disabled:text-neutral-400"
        >
          {t.buyNow}
        </button>

        {product.offers && product.offers.length > 0 && <OffersCarousel offers={product.offers} />}

        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          {[
            ["🚚", t.deliveryTitle, t.deliverySub],
            ["💵", t.codTitle, t.codSub],
            ["🔁", t.exchangeTitle, t.exchangeSub],
            ["🛡️", t.qualityTitle, t.qualitySub],
          ].map(([icon, title, sub]) => (
            <div key={title} className="flex items-start gap-3 rounded-2xl border border-black/5 bg-white p-4">
              <span className="text-xl text-brand">{icon}</span>
              <div>
                <p className="text-sm font-bold">{title}</p>
                <p className="text-xs text-neutral-500">{sub}</p>
              </div>
            </div>
          ))}
        </div>

        {product.description.trim() && (
        <details className="group mt-6 rounded-2xl border border-black/5 bg-white p-5">
          <summary className="flex cursor-pointer list-none items-center justify-between font-bold">
            {t.description}
            <span className="transition group-open:rotate-180">⌄</span>
          </summary>
          <p className="mt-3 whitespace-pre-line text-sm leading-6 text-neutral-600">{product.description}</p>
        </details>
        )}
        <details className="group mt-3 rounded-2xl border border-black/5 bg-white p-5">
          <summary className="flex cursor-pointer list-none items-center justify-between font-bold">
            {t.deliveryExchange}
            <span className="transition group-open:rotate-180">⌄</span>
          </summary>
          <p className="mt-3 text-sm leading-6 text-neutral-600">{t.deliveryExchangeText}</p>
        </details>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setOpen(false)}>
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold">📏 {t.sizeGuide}</h2>
              <button type="button" onClick={() => setOpen(false)} aria-label="Fermer" className="text-2xl leading-none">×</button>
            </div>
            <p className="mt-1 text-xs text-neutral-500">{measureColumns.length ? t.garmentMeasuresNote : t.sizeGuideNote}</p>
            <SizeAlert text={t.sizeCompareAlert} className="mt-3" />
            <table className="mt-4 w-full text-center text-sm">
              <thead>
                <tr className="border-b text-xs uppercase text-neutral-500">
                  <th className="py-2">{t.age}</th>
                  {measureColumns.length ? (
                    measureColumns.map(([key, label]) => <th key={key}>{label}</th>)
                  ) : (
                    <>
                      <th>{t.height}</th>
                      <th>{t.chest}</th>
                      <th>{t.waist}</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {sizes.map((s) => {
                  const m = measuresFor(s);
                  const own = measurementOf.get(s.id);
                  if (measureColumns.length) {
                    return (
                      <tr key={s.id} className={`border-b border-black/5 ${s.id === sizeId ? "bg-brand-soft font-bold" : ""}`}>
                        <td className="py-2 font-bold">{sizeLabel(s, lang)}</td>
                        {measureColumns.map(([key]) => <td key={key}>{own?.[key] ?? "—"}</td>)}
                      </tr>
                    );
                  }
                  return (
                    <tr key={s.id} className={`border-b border-black/5 ${s.id === sizeId ? "bg-brand-soft font-bold" : ""}`}>
                      <td className="py-2 font-bold">{sizeLabel(s, lang)}</td>
                      <td>{m?.height ?? "—"}</td>
                      <td>{m?.chest ?? "—"}</td>
                      <td>{m?.waist ?? "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function SizeAlert({ text, className = "" }: { text: string; className?: string }) {
  return (
    <p role="note" className={`flex items-center justify-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-center text-[13px] font-bold text-amber-700 ring-1 ring-amber-200 ${className}`}>
      <span aria-hidden>⚠</span>
      {text}
      <span aria-hidden>⚠</span>
    </p>
  );
}
