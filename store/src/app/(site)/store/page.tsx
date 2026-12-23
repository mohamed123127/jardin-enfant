import { Suspense } from "react";
import { Message } from "@/components/Message";
import { ShopBrowser } from "@/components/shop/ShopBrowser";
import { ShopHero } from "@/components/shop/ShopHero";
import { getCategories, getProducts } from "@/lib/api";
import type { ProductListItem } from "@/lib/types";

export const metadata = { title: "Boutique — Jardin d'Enfants" };

export default function StorePage() {
  return (
    <>
      {/* <ShopHero /> */}
      <Suspense fallback={<GridSkeleton />}>
        <Products />
      </Suspense>
    </>
  );
}

async function Products() {
  let products: ProductListItem[] | null = null;
  try {
    products = (await getProducts()).data;
  } catch {}
  const categories = await getCategories();

  if (!products) return <Message id="loadError" />;
  if (products.length === 0) return <Message id="noProducts" />;
  return <ShopBrowser products={products} categories={categories} />;
}

function GridSkeleton() {
  return (
    <div className="mx-auto grid max-w-[1440px] grid-cols-2 gap-3 px-4 py-10 md:grid-cols-3 md:gap-5 md:px-8 lg:grid-cols-[210px_repeat(3,1fr)] lg:px-12">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="aspect-[4/5] animate-pulse rounded-[22px] bg-eid-sand lg:first:col-span-1" />
      ))}
    </div>
  );
}
