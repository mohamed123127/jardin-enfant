'use client';

import { useState } from 'react';
import { errorMessage } from '@/lib/api-client';
import { useAppSettings, useUpdateAppSettings } from '../hooks/use-settings';

/** Whether new orders give the customer a coupon. Saved at once. */
export function CouponsSwitch() {
  const { data, isLoading, error: loadError } = useAppSettings();
  const update = useUpdateAppSettings();
  const [error, setError] = useState<string | null>(null);

  if (isLoading) return <p className="text-xs text-slate-400">Loading…</p>;
  if (!data) return <p className="text-xs text-rose-600">{errorMessage(loadError)}</p>;

  const toggle = async () => {
    setError(null);
    try {
      await update.mutateAsync({ couponsEarning: !data.couponsEarning });
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <div className="space-y-3 max-w-2xl">
      <div className="flex items-center justify-between gap-4 rounded-xl border border-[#E5E9EA] px-4 py-3.5">
        <div>
          <p id="coupons-earning-label" className="text-sm font-bold text-slate-800">New orders give a coupon</p>
          <p className="text-xs text-slate-500 mt-0.5">
            {data.couponsEarning ? 'On' : 'Off'}. Coupons that already exist keep working either way, and so do coupons you make by hand.
          </p>
        </div>
        <button
          type="button" role="switch" aria-checked={data.couponsEarning} aria-labelledby="coupons-earning-label"
          onClick={toggle} disabled={update.isPending}
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer disabled:opacity-50 ${data.couponsEarning ? 'bg-[#1757DD]' : 'bg-slate-300'}`}
        >
          <span className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${data.couponsEarning ? 'translate-x-5' : ''}`} />
        </button>
      </div>
      {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
    </div>
  );
}
