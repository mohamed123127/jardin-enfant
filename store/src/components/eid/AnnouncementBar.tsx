"use client";

import { useState } from "react";
import { useLang } from "@/lib/i18n";

export function AnnouncementBar() {
  const { t } = useLang();
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <div className="relative bg-eid-olive px-10 py-2 text-center text-[11px] font-semibold text-white md:text-[13px]">
      <span className="me-1.5" aria-hidden>🎁</span>
      {t.promoBar}
      <button
        type="button"
        onClick={() => setOpen(false)}
        aria-label={t.closeBar}
        className="absolute end-3 top-1/2 -translate-y-1/2 p-1 text-base leading-none opacity-90 hover:opacity-100 md:end-6"
      >
        ×
      </button>
    </div>
  );
}
