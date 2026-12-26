import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Message } from "@/components/Message";
import { ProductView } from "@/components/ProductView";
import { getCategories, getProduct } from "@/lib/api";
import type { ProductDetail } from "@/lib/types";

export default function ProductPage({ params }: PageProps<"/store/[id]">) {
  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 lg:px-12">
      <Suspense fallback={<div className="h-[600px] animate-pulse rounded-[28px] bg-neutral-200" />}>
        <Product params={params} />
      </Suspense>
    </div>
  );
}

async function Product({ params }: { params: PageProps<"/store/[id]">["params"] }) {
  const { id } = await params;
  const productId = Number(id);
  if (!Number.isInteger(productId) || productId < 1) notFound();

  let product: ProductDetail | null = null;
  let failed = false;
  try {
    product = await getProduct(productId);
  } catch {
    failed = true;
  }

  if (failed) return <Message id="loadError" backToShop />;
  if (!product) return <Message id="notFound" backToShop />;

  // The measurement picture is the dress one for products in the "Robes" category.
  const categories = await getCategories();
  const isDress = categories.some(
    (c) =>
      (product?.categoryIds ?? []).includes(c.id) &&
      (/^\s*robes?\s*$/i.test(c.nameFr) || /^\s*(فساتين|فستان|روب|روبة|روبات)\s*$/.test(c.nameAr)),
  );
  return <ProductView product={product} isDress={isDress} />;
}
