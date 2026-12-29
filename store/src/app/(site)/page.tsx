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
import { GroupCarousel } from "@/components/eid/GroupCarousel";
import { getGroups, getProducts } from "@/lib/api";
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

/**
 * One section per group of the admin, with the group's visible products in the store order.
 * Without any group (or when none has a product) it keeps the four newest products.
 */
async function Favorites() {
  try {
    const [groups, all] = await Promise.all([getGroups(), getProducts()]);
    const sections = groups
      .map((group) => ({ group, products: all.data.filter((p) => p.groupIds?.includes(group.id)) }))
      .filter((s) => s.products.length > 0);
    if (sections.length > 0) {
      return sections.map((s) => <GroupCarousel key={s.group.id} group={s.group} products={s.products} />);
    }
  } catch {}
  let products: ProductListItem[] = [];
  try {
    products = (await getProducts(1, 4, "newest")).data;
  } catch {}
  return <FavoritesGrid products={products} fallbackImages={[1, 2, 3, 4].map((i) => `/eid/product-${i}.jpg`)} />;
}
