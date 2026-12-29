'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Pencil, RefreshCw, Search, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Pager } from '@/components/ui/pager';
import { OrderEditModal, OrderModal } from '@/features/orders/order-modal';
import { StatusBadge, STATUS_LABEL } from '@/features/orders/status-badge';
import { useDeleteOrder, useOrders } from '@/features/orders/use-orders';
import { errorMessage } from '@/lib/api-client';
import { formatDateTime, formatPrice, phoneLabel } from '@/lib/format';
import { ORDER_STATUSES, type OrderStatus } from '@/lib/types';

const PAGE_SIZE = 20;

function OrdersContent() {
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<OrderStatus | undefined>();
  const [page, setPage] = useState(1);
  const [searchText, setSearchText] = useState(searchParams.get('search') ?? '');
  const [search, setSearch] = useState(searchText);
  const [openId, setOpenId] = useState<number | null>(null);
  const [editId, setEditId] = useState<number | null>(null);
  const deleteOrder = useDeleteOrder();
  const remove = async (o: { id: number; status: OrderStatus }) => {
    const holds = o.status === 'pending' || o.status === 'confirmed';
    if (!confirm(`Delete order #${o.id} for good?${holds ? ' Its units go back to the stock.' : ''} Its carrier parcel is cancelled.`)) return;
    try {
      await deleteOrder.mutateAsync(o.id);
    } catch (err) {
      alert(errorMessage(err));
    }
  };

  // Wait for a pause in typing before asking the backend.
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchText.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchText]);

  const { data, isLoading, isError, isFetching, dataUpdatedAt, refetch } = useOrders({ page, pageSize: PAGE_SIZE, status, search: search || undefined });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Orders</h1>
          <p className="text-xs text-slate-500 mt-1">Cash on delivery. Confirm, ship and close each order.</p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {dataUpdatedAt > 0 && (
            <span className="text-xs text-slate-400">Updated {new Date(dataUpdatedAt).toLocaleTimeString('fr-FR')}</span>
          )}
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${isFetching ? 'animate-spin' : ''}`} /> Refresh
          </Button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[#E5E9EA] p-4 shadow-sm space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
          <input
            type="text" placeholder="Search by order number, name or phone…" value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            className="w-full pl-10 pr-9 py-2 rounded-xl bg-slate-50 border border-[#E5E9EA] text-xs focus:outline-none focus:border-[#1757DD] focus:ring-1 focus:ring-[#1757DD]"
          />
          {searchText && (
            <button onClick={() => setSearchText('')} aria-label="Clear search" className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"><X className="w-4 h-4" /></button>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[undefined, ...ORDER_STATUSES].map((s) => (
            <button key={s ?? 'all'} onClick={() => { setStatus(s); setPage(1); }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-all ${status === s ? 'bg-[#1757DD] border-[#1757DD] text-white' : 'bg-white border-[#E5E9EA] text-slate-600 hover:bg-slate-50'}`}>
              {s ? STATUS_LABEL[s] : 'All'}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="py-24 text-center text-xs text-slate-400 bg-white rounded-2xl border border-[#E5E9EA]">Loading orders…</div>
      ) : isError || !data ? (
        <div className="flex flex-col items-center py-20 bg-white rounded-2xl border border-rose-200 gap-3">
          <p className="text-rose-500 text-xs font-semibold">Failed to load the orders.</p>
          <button onClick={() => refetch()} className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer">Retry</button>
        </div>
      ) : data.data.length === 0 ? (
        <div className="py-20 text-center text-sm text-slate-500 bg-white rounded-2xl border border-[#E5E9EA]">No orders found.</div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#E5E9EA] shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-400">
                <tr>
                  {['Order', 'Customer', 'Delivery', 'Items', 'Total', 'Status', 'Placed', 'Actions'].map((h) => <th key={h} className="px-4 py-3 font-bold">{h}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.data.map((o) => (
                  <tr key={o.id} onClick={() => setOpenId(o.id)} className="hover:bg-slate-50/60 cursor-pointer">
                    <td className="px-4 py-3 font-bold text-[#1757DD]">#{o.id}</td>
                    <td className="px-4 py-3"><p className="font-semibold text-slate-900">{o.customerName}</p><p className="font-mono text-slate-400">{phoneLabel(o.phone)}</p></td>
                    <td className="px-4 py-3"><p className="text-slate-700">{o.wilaya.nameFr}</p><p className="text-slate-400">{o.deliveryType === 'home' ? 'Home' : 'Stop desk'}</p></td>
                    <td className="px-4 py-3 text-slate-600">{o.itemCount}</td>
                    <td className="px-4 py-3 font-bold text-slate-900">{formatPrice(o.total)}</td>
                    <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                    <td className="px-4 py-3 text-slate-500">{formatDateTime(o.createdAt)}</td>
                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                      <div className="flex gap-1">
                        {(o.status === 'pending' || o.status === 'confirmed') && (
                          <button onClick={() => setEditId(o.id)} aria-label={`Edit order ${o.id}`} className="p-1.5 rounded-lg text-slate-500 hover:text-[#1757DD] hover:bg-slate-100 cursor-pointer"><Pencil className="w-4 h-4" /></button>
                        )}
                        <button onClick={() => remove(o)} aria-label={`Delete order ${o.id}`} className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager meta={data.meta} noun="orders" onPageChange={setPage} />
        </div>
      )}

      {editId != null && <OrderEditModal orderId={editId} onClose={() => setEditId(null)} />}
      {openId != null && <OrderModal orderId={openId} onClose={() => setOpenId(null)} />}
    </div>
  );
}

export default function OrdersPage() {
  return (
    <Suspense fallback={<div className="py-24 text-center text-xs text-slate-400">Loading…</div>}>
      <OrdersContent />
    </Suspense>
  );
}
