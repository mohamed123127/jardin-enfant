"use client";

import Link from "next/link";
import { useLang } from "@/lib/i18n";

type Dict = ReturnType<typeof useLang>["t"];

export function Message({ id, backToShop = false }: { id: "noProducts" | "loadError" | "notFound" | "orderLoadError"; backToShop?: boolean }) {
  const { t } = useLang();
  return (
    <div className="py-24 text-center">
      <p className="text-lg font-semibold text-neutral-500">{t[id as keyof Dict] as string}</p>
      {backToShop && (
        <Link href="/store" className="mt-6 inline-block rounded-xl bg-brand px-6 py-3 text-sm font-bold text-white">
          {t.back}
        </Link>
      )}
    </div>
  );
}
