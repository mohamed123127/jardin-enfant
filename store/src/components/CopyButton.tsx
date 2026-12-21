"use client";

import { useEffect, useRef, useState } from "react";
import { useLang } from "@/lib/i18n";

export function CopyButton({ value }: { value: string }) {
  const { t } = useLang();
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      return;
    }
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button
      type="button"
      onClick={copy}
      className="rounded-full border border-eid-green/30 bg-white px-4 py-1.5 text-xs font-bold text-eid-green transition hover:bg-eid-green hover:text-white"
    >
      {copied ? `✓ ${t.trackingCopied}` : t.trackingCopy}
    </button>
  );
}
