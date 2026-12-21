import { formatPrice } from "@/lib/format";

export function Price({ value, className = "" }: { value: number; className?: string }) {
  return (
    <span className={`price font-extrabold ${className}`}>
      {formatPrice(value)} <span className="text-[0.55em] font-bold text-brand">DA</span>
    </span>
  );
}
