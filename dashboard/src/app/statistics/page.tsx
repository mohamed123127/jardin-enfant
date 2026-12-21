'use client';

import { useState } from 'react';
import { RevenueChart } from '@/features/stats/revenue-chart';
import { useStats } from '@/features/stats/use-stats';
import { STATUS_LABEL } from '@/features/orders/status-badge';
import { formatPrice, isoDay } from '@/lib/format';
import { ORDER_STATUSES } from '@/lib/types';

const RANGES = [
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
  { days: 90, label: '90 days' },
] as const;

function Kpi({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-2xl bg-white border border-[#E5E9EA] p-5 shadow-sm">
      <p className="text-xs font-semibold text-slate-500 mb-1">{label}</p>
      <p className="text-2xl font-bold text-slate-900 tracking-tight">{value}</p>
    </div>
  );
}

/** Horizontal bars with the value written next to each one, so color is never the only cue. */
function BarList({ rows }: { rows: { label: string; value: number; text: string }[] }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  if (rows.length === 0) return <p className="text-xs text-slate-400 py-6 text-center">Nothing yet.</p>;
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.label} className="flex items-center gap-3 text-xs">
          <span className="w-36 truncate text-slate-700" title={r.label}>{r.label}</span>
          <span className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
            <span className="block h-full rounded-full bg-[#1757DD]" style={{ width: `${(r.value / max) * 100}%` }} />
          </span>
          <span className="w-24 text-right font-semibold text-slate-800">{r.text}</span>
        </li>
      ))}
    </ul>
  );
}

export default function StatisticsPage() {
  const [days, setDays] = useState<number>(30);
  const { data, isLoading, isError } = useStats({ from: isoDay(-(days - 1)), to: isoDay() });
  const [showTable, setShowTable] = useState(false);

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Statistics</h1>
          <p className="text-xs text-slate-500 mt-1">Orders placed in the period. Cancelled and returned orders are not counted as sales.</p>
        </div>
        <div className="flex gap-1.5">
          {RANGES.map((r) => (
            <button key={r.days} onClick={() => setDays(r.days)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${days === r.days ? 'bg-[#1757DD] border-[#1757DD] text-white' : 'bg-white border-[#E5E9EA] text-slate-600 hover:bg-slate-50'}`}>
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="py-24 text-center text-xs text-slate-400">Loading statistics…</div>
      ) : isError || !data ? (
        <div className="py-20 text-center text-xs text-rose-500">Failed to load the statistics.</div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Kpi label="Orders" value={data.orders} />
            <Kpi label="Revenue" value={formatPrice(data.revenue)} />
            <Kpi label="Average order" value={formatPrice(data.averageOrder)} />
            <Kpi label="Waiting for you" value={data.pendingOrders} />
          </div>

          <div className="rounded-2xl bg-white border border-[#E5E9EA] p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-slate-900">Revenue per day</h2>
              <button onClick={() => setShowTable((v) => !v)} className="text-xs font-semibold text-[#1757DD] hover:underline cursor-pointer">
                {showTable ? 'Show chart' : 'Show as table'}
              </button>
            </div>
            {showTable ? (
              <div className="max-h-72 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-[10px] uppercase tracking-wider text-slate-400"><tr><th className="py-2">Day</th><th>Orders</th><th className="text-right">Revenue</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {[...data.daily].reverse().map((d) => (
                      <tr key={d.date}><td className="py-1.5">{d.date}</td><td>{d.orders}</td><td className="text-right font-semibold">{formatPrice(d.revenue)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <RevenueChart days={data.daily} />
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-white border border-[#E5E9EA] p-5 shadow-sm">
              <h2 className="text-sm font-bold text-slate-900 mb-4">Orders by status</h2>
              <BarList rows={ORDER_STATUSES.map((s) => ({ label: STATUS_LABEL[s], value: data.statusCounts[s], text: String(data.statusCounts[s]) }))} />
            </div>
            <div className="rounded-2xl bg-white border border-[#E5E9EA] p-5 shadow-sm">
              <h2 className="text-sm font-bold text-slate-900 mb-4">Best sellers</h2>
              <BarList rows={data.topProducts.map((p) => ({ label: p.name, value: p.quantity, text: `${p.quantity} sold` }))} />
            </div>
            <div className="rounded-2xl bg-white border border-[#E5E9EA] p-5 shadow-sm">
              <h2 className="text-sm font-bold text-slate-900 mb-4">Top wilayas</h2>
              <BarList rows={data.topWilayas.map((w) => ({ label: w.name, value: w.orders, text: `${w.orders} orders` }))} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
