"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { unsubscribeFromNotify, type UnsubscribeResult } from "@/app/actions";
import { useLang } from "@/lib/i18n";

/**
 * The page behind the link of our emails. It unsubscribes from the browser, not
 * on load of the server page, so a mail scanner that only fetches the link does
 * not unsubscribe the customer by mistake.
 */
export function UnsubscribeView({ token }: { token: string }) {
  const { t } = useLang();
  const [state, setState] = useState<UnsubscribeResult | "working">(token ? "working" : "invalid");

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    unsubscribeFromNotify(token).then((result) => {
      if (!cancelled) setState(result);
    });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const content = {
    working: { title: t.unsubWorking, text: "", thanks: "" },
    ok: { title: t.unsubTitle, text: t.unsubText, thanks: t.unsubThanks },
    invalid: { title: t.unsubInvalidTitle, text: t.unsubInvalidText, thanks: "" },
    failed: { title: t.unsubFailedTitle, text: t.unsubFailedText, thanks: "" },
  }[state];

  return (
    <main className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center px-6 py-16 text-center">
      <h1 className="font-display text-[26px] font-extrabold text-eid-green md:text-[32px]">{content.title}</h1>
      {content.text && <p className="mt-4 text-[15px] text-eid-ink">{content.text}</p>}
      {content.thanks && <p className="mt-2 text-[15px] text-eid-muted">{content.thanks}</p>}
      {state !== "working" && (
        <Link href="/" className="mt-8 rounded-full bg-eid-green px-6 py-3 text-sm font-bold text-white">
          {t.unsubHome}
        </Link>
      )}
    </main>
  );
}
