"use client";

import Link from "next/link";
import { useState } from "react";
import { CartIcon } from "@/components/Header";
import { CloudImage } from "@/components/CloudImage";
import { formatPriceSpaced } from "@/lib/format";
import { useLang } from "@/lib/i18n";
import { isNew, isPromo } from "@/lib/shop";
import type { ProductListItem } from "@/lib/types";
import { HeartFilled, HeartOutline } from "./Ornaments";

/** Product tile of the Eid theme. The button opens the product page, where size and color are chosen. */
export function EidProductCard({
  product,
  fallbackImage,
  badge,
}: {
  product: ProductListItem;
  /** Static image used when the product has no Cloudinary photo. */
  fallbackImage?: string;
  badge?: "new" | "promo" | null;
}) {
  const { t } = useLang();
  const [liked, setLiked] = useState(false);
  const kind = badge === undefined ? (isPromo(product) ? "promo" : isNew(product) ? "new" : null) : badge;
  const href = `/store/${product.id}`;

  return (
    <article className="group relative rounded-[22px] bg-eid-sand/70 p-2.5 shadow-[0_6px_20px_-12px_rgba(86,135,31,0.45)] ring-1 ring-eid-line md:p-3">
      <Link href={href} className="relative block aspect-square overflow-hidden rounded-[16px] bg-white" aria-label={product.name}>
        {product.mainImage ? (
          <CloudImage
            path={product.mainImage.path}
            alt={product.name}
            fill
            sizes="(min-width: 1024px) 22vw, 50vw"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : fallbackImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={fallbackImage} alt={product.name} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center text-5xl" aria-hidden>🧸</div>
        )}
      </Link>
      {kind && (
        <span
          className={`pointer-events-none absolute start-4 top-4 rounded-md px-2 py-0.5 text-[10px] font-bold text-white md:start-5 md:top-5 ${
            kind === "new" ? "bg-eid-olive" : "bg-eid-orange"
          }`}
        >
          {kind === "new" ? t.badgeNew : t.badgePromo}
        </span>
      )}
      <button
        type="button"
        aria-label={t.wishlist}
        aria-pressed={liked}
        onClick={() => setLiked((v) => !v)}
        className="absolute end-4 top-4 flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-eid-heart shadow-sm md:end-5 md:top-5"
      >
        {liked ? <HeartFilled className="h-4 w-4" /> : <HeartOutline className="h-4 w-4" />}
      </button>

      <div className="px-1 pb-1 pt-3 text-center">
        <h3 className="truncate text-[13px] font-bold text-eid-ink md:text-sm">{product.name}</h3>
        <p dir="ltr" className="price mt-1 flex flex-wrap items-baseline justify-center gap-x-2 text-sm font-extrabold text-eid-olive">
          {product.oldPrice != null && product.oldPrice > product.sellingPrice && (
            <span className="text-[11px] font-semibold text-eid-muted line-through">
              {formatPriceSpaced(product.oldPrice)} DA
            </span>
          )}
          <span className={isPromo(product) ? "text-eid-orange" : ""}>{formatPriceSpaced(product.sellingPrice)} DA</span>
        </p>
        <Link
          href={href}
          className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-eid-gold px-3 py-2 text-[11px] font-bold text-eid-ink transition-colors hover:bg-eid-gold-deep md:text-xs"
        >
          <CartIcon className="h-3.5 w-3.5" />
          {t.addToCart}
        </Link>
      </div>
    </article>
  );
}
