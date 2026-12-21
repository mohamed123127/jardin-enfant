import { Suspense } from "react";
import { CategoryRail } from "@/components/eid/CategoryRail";
import { CollectionCards } from "@/components/eid/CollectionCards";
import { EidHero } from "@/components/eid/EidHero";
import { FavoritesGrid } from "@/components/eid/FavoritesGrid";
import { Newsletter } from "@/components/eid/Newsletter";
import { OfferBanner } from "@/components/eid/OfferBanner";
import { SizeGuide } from "@/components/eid/SizeGuide";
import { Testimonials } from "@/components/eid/Testimonials";
import { TrustBar } from "@/components/eid/TrustBar";
import { getProducts } from "@/lib/api";
import type { ProductListItem } from "@/lib/types";

export default function Home() {
  return (
    <>
      <EidHero />
      {/* <CollectionCards /> */}
      <CategoryRail />
      <Suspense>
        <Favorites />
      </Suspense>
      <SizeGuide />
      <OfferBanner />
      <TrustBar />
      {/* <Testimonials /> */}
      <Newsletter />
    </>
  );
}

/** Four newest visible products. Renders nothing when the API is down. */
async function Favorites() {
  let products: ProductListItem[] = [];
  try {
    products = (await getProducts(1, 4)).data;
  } catch {}
  return <FavoritesGrid products={products} fallbackImages={[1, 2, 3, 4].map((i) => `/eid/product-${i}.jpg`)} />;
}
