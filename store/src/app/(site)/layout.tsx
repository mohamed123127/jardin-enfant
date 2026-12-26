import { Suspense } from "react";
import { AnnouncementBar } from "@/components/eid/AnnouncementBar";
import { SiteFooter } from "@/components/eid/SiteFooter";
import { Header } from "@/components/Header";
import { getCategories } from "@/lib/api";

/** The header with the categories of the admin in its "Boutique" menu. */
async function HeaderWithCategories() {
  return <Header categories={await getCategories()} />;
}

/** Chrome shared by every shop page; the coming-soon page has none of it. */
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <AnnouncementBar />
      <Suspense fallback={<div className="h-16 md:h-[76px]" />}>
        <HeaderWithCategories />
      </Suspense>
      <main>{children}</main>
      <Suspense>
        <SiteFooter />
      </Suspense>
    </>
  );
}
