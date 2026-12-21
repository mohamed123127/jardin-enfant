'use client';

import { useEffect, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Pager } from '@/components/ui/pager';
import { CouponMetrics } from '@/features/coupons/coupon-metrics';
import { CouponModal } from '@/features/coupons/coupon-modal';
import { CouponStatusBadge } from '@/features/coupons/coupon-status-badge';
import { useCoupons, useSetCouponEnabled } from '@/features/coupons/use-coupons';
import { OrderModal } from '@/features/orders/order-modal';
import { errorMessage } from '@/lib/api-client';
import { formatDate, formatPrice } from '@/lib/format';
import type { Coupon, CouponStatus } from '@/lib/types';

/** What the admin can do with a coupon. A used or expired one is finished. */
const ACTION: Partial<Record<CouponStatus, { label: string; enabled: boolean }>> = {
  active: { label: 'Deactivate', enabled: false },
  waiting: { label: 'Deactivate', enabled: false },
  disabled: { label: 'Activate', enabled: true },
};

function expiryLabel(coupon: Coupon) {
  if (coupon.expiresAt) return formatDate(coupon.expiresAt);
  return coupon.status === 'waiting' ? '1 year after delivery' : '—';
}

export default function CouponsPage() {
  const [page, setPage] = useState(1);
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const [openOrderId, setOpenOrderId] = useState<number | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => { setSearch(text.trim()); setPage(1); }, 300);
    return () => clearTimeout(timer);
  }, [text]);

  const { data, isLoading, isError, refetch } = useCoupons({ page, pageSize: 20, search: search || undefined });
  const setEnabled = useSetCouponEnabled();

  const toggle = async (id: number, enabled: boolean) => {
    try {
      await setEnabled.mutateAsync({ id, enabled });
    } catch (err) {
      alert(errorMessage(err));
    }
  };

  const orderLink = (id: number) => (
    <button onClick={() => setOpenOrderId(id)} className="font-semibold text-[#1757DD] hover:underline cursor-pointer">#{id}</button>
  );

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Coupons</h1>
          <p className="text-xs text-slate-500 mt-1">Orders earn a coupon that works after delivery. You can also create one by hand.</p>
        </div>
        <button onClick={() => setCreating(true)} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1757DD] hover:bg-[#1348BE] text-white text-xs font-bold shadow-sm self-start cursor-pointer">
          <Plus className="w-4 h-4" /> New coupon
        </button>
      </div>

      <CouponMetrics />

      <div className="relative bg-white rounded-2xl border border-[#E5E9EA] p-4 shadow-sm">
        <Search className="w-4 h-4 text-slate-400 absolute left-7 top-7 pointer-events-none" />
        <input type="text" placeholder="Search by code…" maxLength={20} value={text} onChange={(e) => setText(e.target.value)}
          className="w-full pl-10 pr-9 py-2 rounded-xl bg-slate-50 border border-[#E5E9EA] text-xs focus:outline-none focus:border-[#1757DD] focus:ring-1 focus:ring-[#1757DD]" />
        {text && <button onClick={() => setText('')} aria-label="Clear search" className="absolute right-7 top-6 text-slate-400 hover:text-slate-600 cursor-pointer"><X className="w-4 h-4" /></button>}
      </div>

      {isLoading ? (
        <div className="py-24 text-center text-xs text-slate-400 bg-white rounded-2xl border border-[#E5E9EA]">Loading coupons…</div>
      ) : isError || !data ? (
        <div className="flex flex-col items-center py-20 bg-white rounded-2xl border border-rose-200 gap-3">
          <p className="text-rose-500 text-xs font-semibold">Failed to load the coupons.</p>
          <button onClick={() => refetch()} className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer">Retry</button>
        </div>
      ) : data.data.length === 0 ? (
        <div className="py-20 text-center text-sm text-slate-500 bg-white rounded-2xl border border-[#E5E9EA]">{search ? 'No coupon matches this code.' : 'No coupons yet.'}</div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#E5E9EA] shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-400">
                <tr>{['Code', 'Value', 'Status', 'Earned by', 'Used on', 'Expires', ''].map((h) => <th key={h} className="px-4 py-3 font-bold">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.data.map((c) => {
                  const action = ACTION[c.status];
                  return (
                    <tr key={c.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3 font-mono font-bold tracking-wider text-slate-900">{c.code}</td>
                      <td className="px-4 py-3 font-bold text-slate-900">{formatPrice(c.value)}</td>
                      <td className="px-4 py-3"><CouponStatusBadge status={c.status} /></td>
                      <td className="px-4 py-3 text-slate-500">{c.earnedOrderId === null ? 'By hand' : orderLink(c.earnedOrderId)}</td>
                      <td className="px-4 py-3 text-slate-500">{c.redeemedOrderId === null ? '—' : orderLink(c.redeemedOrderId)}</td>
                      <td className="px-4 py-3 text-slate-500">{expiryLabel(c)}</td>
                      <td className="px-4 py-3 text-right">
                        {action && (
                          <Button variant="outline" size="sm" isLoading={setEnabled.isPending && setEnabled.variables?.id === c.id}
                            onClick={() => toggle(c.id, action.enabled)}>
                            {action.label}
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pager meta={data.meta} noun="coupons" onPageChange={setPage} />
        </div>
      )}

      {creating && <CouponModal onClose={() => setCreating(false)} />}
      {openOrderId !== null && <OrderModal orderId={openOrderId} onClose={() => setOpenOrderId(null)} />}
    </div>
  );
}
