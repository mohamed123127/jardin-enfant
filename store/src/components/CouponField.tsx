import type { CouponState } from "@/lib/checkout-form";
import type { useLang } from "@/lib/i18n";

type Props = {
  input: string;
  coupon: CouponState;
  subtotal: number;
  onType: (value: string) => void;
  onApply: () => void;
  onRemove: () => void;
} & Pick<ReturnType<typeof useLang>, "t">;

export function CouponField({ input, coupon, subtotal, onType, onApply, onRemove, t }: Props) {
  const rejected = coupon.status === "rejected" ? coupon.reason : null;
  return (
    <div data-invalid={rejected ? "" : undefined} className="mt-6">
      <label htmlFor="coupon" className="text-xs font-bold text-neutral-700">🎁 {t.couponLabel}</label>
      {coupon.status === "applied" ? (
        <div role="status" className="mt-1.5 rounded-xl bg-green-50 px-4 py-3 text-sm font-semibold text-ok">
          <div className="flex items-center justify-between gap-3">
            <span>✓ {t.couponApplied(coupon.code, coupon.value)}</span>
            <button type="button" onClick={onRemove} className="shrink-0 underline">{t.remove}</button>
          </div>
          {coupon.value > subtotal && <p className="mt-1 text-xs">{t.couponRest}</p>}
        </div>
      ) : (
        <div className="mt-1.5 flex gap-2">
          <input
            id="coupon"
            value={input}
            onChange={(e) => onType(e.target.value.toUpperCase())}
            // Enter applies the code. Left alone it would send the order.
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              onApply();
            }}
            aria-invalid={!!rejected}
            placeholder={t.couponPh}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={20}
            className="h-12 min-w-0 flex-1 rounded-xl border border-black/10 bg-white px-4 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20 aria-invalid:border-sale"
          />
          <button
            type="button"
            onClick={onApply}
            disabled={!input.trim() || coupon.status === "checking"}
            className="h-12 shrink-0 rounded-xl border-2 border-brand px-5 text-sm font-bold text-brand transition hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-50"
          >
            {coupon.status === "checking" ? t.couponChecking : t.couponApply}
          </button>
        </div>
      )}
      {rejected && (
        <p role="alert" className="mt-1 text-[11px] font-semibold text-sale">
          {t.couponErrors[rejected]}{" "}
          <button type="button" onClick={onRemove} className="underline">{t.remove}</button>
        </p>
      )}
    </div>
  );
}
