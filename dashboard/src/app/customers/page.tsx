'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Search, X } from 'lucide-react';
import { Pager } from '@/components/ui/pager';
import { useCustomers } from '@/features/customers/use-customers';
import { formatDate, formatPrice, phoneLabel } from '@/lib/format';

export default function CustomersPage() {
  const [page, setPage] = useState(1);
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => { setSearch(text.trim()); setPage(1); }, 300);
    return () => clearTimeout(timer);
  }, [text]);

  const { data, isLoading, isError, refetch } = useCustomers({ page, pageSize: 20, search: search || undefined });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Customers</h1>
        <p className="text-xs text-slate-500 mt-1">Customers order without an account. One phone number is one customer.</p>
      </div>

      <div className="relative bg-white rounded-2xl border border-[#E5E9EA] p-4 shadow-sm">
        <Search className="w-4 h-4 text-slate-400 absolute left-7 top-7 pointer-events-none" />
        <input type="text" placeholder="Search by name or phone…" value={text} onChange={(e) => setText(e.target.value)}
          className="w-full pl-10 pr-9 py-2 rounded-xl bg-slate-50 border border-[#E5E9EA] text-xs focus:outline-none focus:border-[#1757DD] focus:ring-1 focus:ring-[#1757DD]" />
        {text && <button onClick={() => setText('')} aria-label="Clear search" className="absolute right-7 top-6 text-slate-400 hover:text-slate-600 cursor-pointer"><X className="w-4 h-4" /></button>}
      </div>

      {isLoading ? (
        <div className="py-24 text-center text-xs text-slate-400 bg-white rounded-2xl border border-[#E5E9EA]">Loading customers…</div>
      ) : isError || !data ? (
        <div className="flex flex-col items-center py-20 bg-white rounded-2xl border border-rose-200 gap-3">
          <p className="text-rose-500 text-xs font-semibold">Failed to load the customers.</p>
          <button onClick={() => refetch()} className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer">Retry</button>
        </div>
      ) : data.data.length === 0 ? (
        <div className="py-20 text-center text-sm text-slate-500 bg-white rounded-2xl border border-[#E5E9EA]">No customers yet. They appear with the first order.</div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#E5E9EA] shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-400">
                <tr>{['Customer', 'Wilaya', 'Orders', 'Delivered', 'Spent', 'Last order', ''].map((h) => <th key={h} className="px-4 py-3 font-bold">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.data.map((c) => (
                  <tr key={c.phone} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3"><p className="font-semibold text-slate-900">{c.name}</p><p className="font-mono text-slate-400">{phoneLabel(c.phone)}</p></td>
                    <td className="px-4 py-3 text-slate-600">{c.wilayaFr}</td>
                    <td className="px-4 py-3 text-slate-600">{c.orders}</td>
                    <td className="px-4 py-3 text-slate-600">{c.delivered}</td>
                    <td className="px-4 py-3 font-bold text-slate-900">{formatPrice(c.spent)}</td>
                    <td className="px-4 py-3 text-slate-500">{formatDate(c.lastOrderAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <Link href={`/orders?search=${c.phone}`} className="text-[#1757DD] font-semibold hover:underline">Orders →</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager meta={data.meta} noun="customers" onPageChange={setPage} />
        </div>
      )}
    </div>
  );
}
