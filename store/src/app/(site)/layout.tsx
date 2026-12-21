import { Suspense } from "react";
import { AnnouncementBar } from "@/components/eid/AnnouncementBar";
import { SiteFooter } from "@/components/eid/SiteFooter";
import { Header } from "@/components/Header";

/** Chrome shared by every shop page; the coming-soon page has none of it. */
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <AnnouncementBar />
      <Suspense fallback={<div className="h-16 md:h-[76px]" />}>
        <Header />
      </Suspense>
      <main>{children}</main>
      <Suspense>
        <SiteFooter />
      </Suspense>
    </>
  );
}
