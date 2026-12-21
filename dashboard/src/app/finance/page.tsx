'use client';

import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Pager } from '@/components/ui/pager';
import { errorMessage } from '@/lib/api-client';
import { formatDate, formatPrice, isoDay } from '@/lib/format';
import type { Transaction } from '@/lib/types';
import { TransactionModal } from '@/features/finance/transaction-modal';
import { useDeleteTransaction, useFinanceSummary, useSales, useTransactions } from '@/features/finance/use-finance';

const PRESETS = [
  { id: 'month', label: 'This month', range: () => ({ from: isoDay().slice(0, 8) + '01', to: isoDay() }) },
  { id: '30', label: 'Last 30 days', range: () => ({ from: isoDay(-29), to: isoDay() }) },
  { id: 'all', label: 'All time', range: () => ({}) },
] as const;

function Card({ label, value, hint, tone = 'text-slate-900' }: { label: string; value: string; hint?: string; tone?: string }) {
  return (
    <div className="rounded-2xl bg-white border border-[#E5E9EA] p-5 shadow-sm">
      <p className="text-xs font-semibold text-slate-500 mb-1">{label}</p>
      <p className={`text-2xl font-bold tracking-tight ${tone}`}>{value}</p>
      {hint && <p className="text-[11px] text-slate-400 mt-1">{hint}</p>}
    </div>
  );
}

export default function FinancePage() {
  const [preset, setPreset] = useState<(typeof PRESETS)[number]['id']>('month');
  const [type, setType] = useState<'income' | 'expense' | undefined>();
  const [page, setPage] = useState(1);
  const [salesPage, setSalesPage] = useState(1);
  const [modal, setModal] = useState<{ transaction?: Transaction } | null>(null);
  const period = PRESETS.find((p) => p.id === preset)!.range();

  const summary = useFinanceSummary(period);
  const list = useTransactions({ ...period, page, pageSize: 15, type });
  const sales = useSales({ ...period, page: salesPage, pageSize: 15 });
  const remove = useDeleteTransaction();
  const s = summary.data;

  const onDelete = async (t: Transaction) => {
    if (!confirm(`Delete "${t.category}" (${formatPrice(t.amount)})?`)) return;
    try {
      await remove.mutateAsync(t.id);
    } catch (err) {
      alert(errorMessage(err));
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Finance</h1>
          <p className="text-xs text-slate-500 mt-1">Sales come from delivered orders. Add your expenses and other income by hand.</p>
        </div>
        <button onClick={() => setModal({})} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1757DD] hover:bg-[#1348BE] text-white text-xs font-bold shadow-sm self-start cursor-pointer">
          <Plus className="w-4 h-4" /> New transaction
        </button>
      </div>

      <div className="flex gap-1.5">
        {PRESETS.map((p) => (
          <button key={p.id} onClick={() => { setPreset(p.id); setPage(1); setSalesPage(1); }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${preset === p.id ? 'bg-[#1757DD] border-[#1757DD] text-white' : 'bg-white border-[#E5E9EA] text-slate-600 hover:bg-slate-50'}`}>
            {p.label}
          </button>
        ))}
      </div>

      {s && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card label="Revenue" value={formatPrice(s.revenue)} hint={`${s.deliveredOrders} delivered orders`} />
            <Card label="Cost of goods" value={formatPrice(s.costOfGoods)} hint={`Gross profit ${formatPrice(s.grossProfit)}`} />
            <Card label="Expenses" value={formatPrice(s.expenses)} hint={`Other income ${formatPrice(s.otherIncome)}`} />
            <Card label="Net profit" value={formatPrice(s.profit)} tone={s.profit < 0 ? 'text-rose-600' : 'text-[#1757DD]'} hint="Revenue − goods + other income − expenses" />
          </div>
          {s.expensesByCategory.length > 0 && (
            <div className="rounded-2xl bg-white border border-[#E5E9EA] p-5 shadow-sm">
              <p className="text-xs font-bold text-slate-700 mb-3">Expenses by category</p>
              <ul className="space-y-2">
                {s.expensesByCategory.map((c) => (
                  <li key={c.category} className="flex items-center gap-3 text-xs">
                    <span className="w-32 truncate text-slate-600">{c.category}</span>
                    <span className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                      <span className="block h-full rounded-full bg-[#1757DD]" style={{ width: `${(c.amount / s.expenses) * 100}%` }} />
                    </span>
                    <span className="w-28 text-right font-semibold text-slate-800">{formatPrice(c.amount)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}

      <div className="bg-white rounded-2xl border border-[#E5E9EA] shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E5E9EA]">
          <h2 className="text-sm font-bold text-slate-900">Delivered orders</h2>
        </div>
        {!sales.data || sales.data.data.length === 0 ? (
          <p className="py-12 text-center text-xs text-slate-400">{sales.isLoading ? 'Loading…' : 'No delivered orders in this period.'}</p>
        ) : (
          <>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-400">
                <tr>{['Delivered', 'Order', 'Customer', 'Revenue', 'Cost', 'Profit'].map((h) => <th key={h} className="px-4 py-3 font-bold">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sales.data.data.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 text-slate-500">{formatDate(o.deliveredAt)}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">#{o.id}</td>
                    <td className="px-4 py-3 text-slate-600">{o.customerName}</td>
                    <td className="px-4 py-3 font-bold text-[#1757DD]">+{formatPrice(o.revenue)}</td>
                    <td className="px-4 py-3 text-rose-600">−{formatPrice(o.costOfGoods)}</td>
                    <td className={`px-4 py-3 font-bold ${o.profit < 0 ? 'text-rose-600' : 'text-slate-900'}`}>{formatPrice(o.profit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pager meta={sales.data.meta} noun="orders" onPageChange={setSalesPage} />
          </>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-[#E5E9EA] shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#E5E9EA]">
          <h2 className="text-sm font-bold text-slate-900">Transactions</h2>
          <div className="flex gap-1">
            {[undefined, 'income', 'expense'].map((t) => (
              <button key={t ?? 'all'} onClick={() => { setType(t as typeof type); setPage(1); }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize cursor-pointer ${type === t ? 'bg-blue-50 text-[#1757DD]' : 'text-slate-500 hover:bg-slate-50'}`}>
                {t ?? 'All'}
              </button>
            ))}
          </div>
        </div>
        {!list.data || list.data.data.length === 0 ? (
          <p className="py-12 text-center text-xs text-slate-400">{list.isLoading ? 'Loading…' : 'No transactions in this period.'}</p>
        ) : (
          <>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-400">
                <tr>{['Date', 'Category', 'Note', 'Amount', ''].map((h) => <th key={h} className="px-4 py-3 font-bold">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.data.data.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 text-slate-500">{formatDate(t.date)}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{t.category}</td>
                    <td className="px-4 py-3 text-slate-500">{t.note ?? '—'}</td>
                    <td className={`px-4 py-3 font-bold ${t.type === 'income' ? 'text-[#1757DD]' : 'text-rose-600'}`}>
                      {t.type === 'income' ? '+' : '−'}{formatPrice(t.amount)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <button onClick={() => setModal({ transaction: t })} title="Edit" className="p-2 rounded-lg text-slate-400 hover:text-[#1757DD] hover:bg-blue-50 cursor-pointer"><Pencil className="w-4 h-4" /></button>
                        <button onClick={() => onDelete(t)} title="Delete" className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pager meta={list.data.meta} noun="transactions" onPageChange={setPage} />
          </>
        )}
      </div>

      {modal && <TransactionModal key={modal.transaction?.id ?? 'new'} transaction={modal.transaction} onClose={() => setModal(null)} />}
    </div>
  );
}
