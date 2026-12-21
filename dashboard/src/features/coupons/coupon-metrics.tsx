'use client';

import Link from 'next/link';
import { formatPrice } from '@/lib/format';
import { useCouponStats } from './use-coupons';

const count = (n: number) => `${n} coupon${n === 1 ? '' : 's'}`;

function Metric({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="h-full rounded-2xl bg-white border border-[#E5E9EA] p-5 shadow-sm">
      <p className="text-xs font-semibold text-slate-500 mb-1">{label}</p>
      <p className="text-2xl font-bold tracking-tight text-slate-900">{value}</p>
      {hint && <p className="text-[11px] text-slate-400 mt-1">{hint}</p>}
    </div>
  );
}

/** Used and remaining coupons, on the home page and on the coupons page. */
export function CouponMetrics({ href }: { href?: string }) {
  const { data } = useCouponStats();
  const metrics = (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <Metric
        label="Used coupons"
        value={data ? `${count(data.used.count)} · ${formatPrice(data.used.total)}` : '—'}
      />
      <Metric
        label="Remaining coupons"
        value={data ? `${count(data.remaining.count)} · ${formatPrice(data.remaining.total)}` : '—'}
        hint={data && data.waiting.count > 0
          ? `Including ${count(data.waiting.count)} (${formatPrice(data.waiting.total)}) waiting for delivery`
          : undefined}
      />
    </div>
  );
  return href ? <Link href={href} className="block">{metrics}</Link> : metrics;
}
