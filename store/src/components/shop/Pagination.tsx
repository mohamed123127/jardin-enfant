"use client";

import { useLang } from "@/lib/i18n";

export function Pagination({ page, pages, onChange }: { page: number; pages: number; onChange: (p: number) => void }) {
  const { t } = useLang();
  if (pages <= 1) return null;
  const btn = "flex h-8 w-8 items-center justify-center rounded-full text-[13px] font-semibold ring-1 ring-eid-line bg-white text-eid-ink hover:bg-eid-gold-soft disabled:opacity-40 disabled:hover:bg-white";
  return (
    <nav className="mt-8 flex items-center justify-center gap-2" aria-label={t.page}>
      <button type="button" className={btn} disabled={page === 1} onClick={() => onChange(page - 1)} aria-label={t.previous}>
        <span aria-hidden className="rtl:-scale-x-100">←</span>
      </button>
      {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
        <button
          key={p}
          type="button"
          aria-current={p === page ? "page" : undefined}
          onClick={() => onChange(p)}
          className={`${btn} ${p === page ? "!bg-eid-green !text-white !ring-eid-green" : ""}`}
        >
          {p}
        </button>
      ))}
      <button type="button" className={btn} disabled={page === pages} onClick={() => onChange(page + 1)} aria-label={t.next}>
        <span aria-hidden className="rtl:-scale-x-100">→</span>
      </button>
    </nav>
  );
}
