"use client";

import { useLang } from "@/lib/i18n";
import type { ProductListItem } from "@/lib/types";
import { EidProductCard } from "./EidProductCard";
import { SectionHeading } from "./SectionHeading";

/** Four featured products. `fallbackImages[i]` stands in when the API product has no photo. */
export function FavoritesGrid({
  products,
  fallbackImages = [],
}: {
  products: ProductListItem[];
  fallbackImages?: string[];
}) {
  const { t } = useLang();
  if (products.length === 0) return null;
  return (
    <section className="mx-auto max-w-[1440px] px-4 pt-10 md:px-8 md:pt-14 lg:px-12">
      <SectionHeading title={t.favTitle} />
      <div className="mt-6 grid grid-cols-2 gap-3 md:gap-5 lg:grid-cols-4">
        {products.map((p, i) => (
          <EidProductCard key={p.id} product={p} fallbackImage={fallbackImages[i]} />
        ))}
      </div>
    </section>
  );
}
