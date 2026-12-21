"use client";

import Link from "next/link";
import { discountPercent, formatPrice } from "@/lib/format";
import { useLang } from "@/lib/i18n";
import type { ProductListItem } from "@/lib/types";
import { CloudImage } from "./CloudImage";
import { Price } from "./Price";

export function ProductCard({ product }: { product: ProductListItem }) {
  const { t } = useLang();
  const stock = product.totalStock ?? 0;
  const discount = discountPercent(product.sellingPrice, product.oldPrice);

  return (
    <Link href={`/store/${product.id}`} className="group block">
      <div className="relative aspect-square overflow-hidden rounded-[28px] bg-white shadow-md ring-1 ring-black/5">
        {product.mainImage ? (
          <CloudImage
            path={product.mainImage.path}
            alt={product.name}
            fill
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-5xl">🧸</div>
        )}
        {discount > 0 && (
          <span className="absolute start-3 top-3 rounded-full bg-sale px-3 py-1 text-xs font-bold text-white shadow">
            -{discount}%
          </span>
        )}
      </div>
      <p className="mt-4 text-xs font-bold uppercase tracking-wider text-brand">{t.brand}</p>
      <div className="mt-2 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-base font-bold">{product.name}</h3>
          <p className={`mt-1 flex items-center gap-1.5 text-xs font-semibold ${stock > 0 ? "text-ok" : "text-sale"}`}>
            <span className={`inline-block h-1.5 w-1.5 rounded-full ${stock > 0 ? "bg-ok" : "bg-sale"}`} />
            {stock > 0 ? `${stock} ${t.inStock}` : t.outOfStock}
          </p>
        </div>
        <div className="shrink-0 text-end">
          {product.oldPrice && (
            <p className="price text-xs text-neutral-400 line-through">{formatPrice(product.oldPrice)} DA</p>
          )}
          <Price value={product.sellingPrice} className="text-xl" />
        </div>
      </div>
    </Link>
  );
}
