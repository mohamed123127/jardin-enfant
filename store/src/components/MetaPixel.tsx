"use client";

import { usePathname } from "next/navigation";
import Script from "next/script";
import { useEffect } from "react";
import { META_PIXEL_ID, pageView } from "@/lib/metaPixel";

/** Loads the Meta Pixel and reports a PageView on every route change. Renders nothing without a pixel id. */
export function MetaPixel() {
  const pathname = usePathname();

  useEffect(() => {
    pageView(pathname);
  }, [pathname]);

  if (!META_PIXEL_ID) return null;
  return (
    <>
      <Script id="meta-pixel" src="https://connect.facebook.net/en_US/fbevents.js" strategy="afterInteractive" />
      <noscript>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          height="1"
          width="1"
          style={{ display: "none" }}
          alt=""
          src={`https://www.facebook.com/tr?id=${META_PIXEL_ID}&ev=PageView&noscript=1`}
        />
      </noscript>
    </>
  );
}
