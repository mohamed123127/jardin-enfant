/** Brand logo image. `tone="light"` sits it on a cream chip so it stays readable on green backgrounds. */
export function Logo({ tone = "dark", className = "" }: { tone?: "dark" | "light"; className?: string }) {
  return (
    <span className={`inline-flex select-none ${tone === "light" ? "rounded-2xl bg-eid-cream px-3 py-1.5" : ""} ${className}`} dir="ltr">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.png" alt="Jardin d'Enfants" width={900} height={422} className="h-auto w-full" />
    </span>
  );
}
