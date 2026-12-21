'use client';

import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { errorMessage } from '@/lib/api-client';
import type { Wilaya } from '@/lib/types';
import { useUpdateWilaya, useWilayas } from '../hooks/use-settings';

function FeeCell({ wilaya, field }: { wilaya: Wilaya; field: 'homeFee' | 'deskFee' }) {
  const update = useUpdateWilaya();
  const [value, setValue] = useState(String(wilaya[field]));
  const [error, setError] = useState(false);
  const dirty = value !== '' && Number(value) !== wilaya[field];

  const save = async () => {
    setError(false);
    try {
      await update.mutateAsync({ id: wilaya.id, data: { [field]: Math.round(Number(value)) } });
    } catch (err) {
      setError(true);
      alert(errorMessage(err));
    }
  };

  return (
    <input
      type="number" min={0} step={10} value={value} aria-label={`${wilaya.nameFr} ${field === 'homeFee' ? 'home' : 'stop desk'} fee`}
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => dirty && save()}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      className={`h-8 w-24 rounded-lg border px-2 text-xs focus:outline-none focus:border-[#1757DD] ${error ? 'border-rose-500' : dirty ? 'border-amber-400 bg-amber-50' : 'border-[#E5E9EA]'}`}
    />
  );
}

/** Delivery fees per wilaya: one price for home delivery, one for the stop desk. Saved when you leave the field. */
export function DeliveryManager() {
  const { data: wilayas = [], isLoading } = useWilayas();
  const [search, setSearch] = useState('');
  const unset = wilayas.filter((w) => w.homeFee === 0 && w.deskFee === 0).length;
  const shown = wilayas.filter((w) =>
    `${w.id} ${w.nameFr} ${w.nameAr}`.toLowerCase().includes(search.trim().toLowerCase()),
  );

  return (
    <div className="space-y-4">
      {unset > 0 && (
        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5">
          {unset} of {wilayas.length} wilayas still have no fee (0 DA), so their delivery is free at checkout.
        </p>
      )}
      <Input placeholder="Search a wilaya…" value={search} onChange={(e) => setSearch(e.target.value)} />
      {isLoading ? (
        <p className="text-xs text-slate-400">Loading wilayas…</p>
      ) : (
        <div className="max-h-[560px] overflow-y-auto rounded-xl border border-[#E5E9EA]">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-slate-50 text-[10px] uppercase tracking-wider text-slate-400">
              <tr><th className="px-4 py-2.5 font-bold">Wilaya</th><th className="px-4 py-2.5 font-bold">Home (DA)</th><th className="px-4 py-2.5 font-bold">Stop desk (DA)</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {shown.map((w) => (
                <tr key={w.id}>
                  <td className="px-4 py-2">
                    <span className="font-mono text-slate-400 mr-2">{String(w.id).padStart(2, '0')}</span>
                    <span className="font-semibold text-slate-800">{w.nameFr}</span>
                    <span className="text-slate-400 ml-2" dir="rtl">{w.nameAr}</span>
                  </td>
                  <td className="px-4 py-2"><FeeCell key={`h${w.homeFee}`} wilaya={w} field="homeFee" /></td>
                  <td className="px-4 py-2"><FeeCell key={`d${w.deskFee}`} wilaya={w} field="deskFee" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
