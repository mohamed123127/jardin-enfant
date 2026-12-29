'use client';

import { useState } from 'react';
import { Check, MessageCircle, Phone, X } from 'lucide-react';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ProductThumb } from '@/components/ui/product-thumb';
import { CouponStatusBadge } from '@/features/coupons/coupon-status-badge';
import { errorMessage } from '@/lib/api-client';
import { formatDateTime, formatPrice, phoneLabel } from '@/lib/format';
import { NEXT_STATUSES, type Order, type OrderStatus } from '@/lib/types';
import { StatusBadge, STATUS_LABEL } from './status-badge';
import { useWilayas } from '@/features/settings/hooks/use-settings';
import { OrderItemsEditor, type DraftItem } from './order-items-editor';
import { useOrder, useSetOrderStatus, useStopDesks, useUpdateOrder } from './use-orders';

const ACTION_LABEL: Partial<Record<OrderStatus, string>> = {
  confirmed: 'Confirm order',
  shipped: 'Mark as shipped',
  delivered: 'Mark as delivered',
  cancelled: 'Cancel order',
  returned: 'Mark as returned',
};

const DANGER: OrderStatus[] = ['cancelled', 'returned'];

const selectClass =
  'h-10 w-full rounded-xl border border-[#E5E9EA] bg-white px-3 text-sm text-slate-800 focus:outline-none focus:border-[#1757DD] focus:ring-2 focus:ring-[#1757DD]/15';

function EditForm({ order, onDone }: { order: Order; onDone: () => void }) {
  const update = useUpdateOrder();
  const { data: wilayas } = useWilayas();
  const [form, setForm] = useState({
    customerName: order.customerName,
    phone: order.phone,
    wilayaId: order.wilaya.id,
    commune: order.commune,
    address: order.address ?? '',
    deliveryType: order.deliveryType,
    stopDeskId: order.stopDeskId ?? '',
    note: order.note ?? '',
  });
  const [items, setItems] = useState<DraftItem[]>(() =>
    order.items.map((i) => ({
      key: i.id,
      productId: i.productId,
      productName: i.productName,
      variantId: i.variantId,
      label: `${i.sizeName} · ${i.colorName}`,
      quantity: i.quantity,
    })),
  );
  const [error, setError] = useState<string | null>(null);

  const placeChanged = form.wilayaId !== order.wilaya.id || form.deliveryType !== order.deliveryType;
  const { data: desks } = useStopDesks(form.deliveryType === 'desk' ? form.wilayaId : null);
  const heldBy = new Map<number, number>();
  for (const i of order.items) if (i.variantId != null) heldBy.set(i.variantId, (heldBy.get(i.variantId) ?? 0) + i.quantity);

  const itemsChanged =
    items.length !== order.items.length ||
    items.some((d) => {
      const o = order.items.find((i) => i.id === d.key);
      return !o || o.variantId !== d.variantId || o.quantity !== d.quantity;
    });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (itemsChanged && items.some((i) => i.variantId == null)) {
      setError('Choose the size and color of every item, or remove the line.');
      return;
    }
    if (form.deliveryType === 'desk' && (placeChanged || form.stopDeskId !== (order.stopDeskId ?? '')) && !form.stopDeskId) {
      setError('Choose a stop desk.');
      return;
    }
    try {
      await update.mutateAsync({
        id: order.id,
        data: {
          customerName: form.customerName,
          phone: form.phone,
          commune: form.commune,
          address: form.address.trim() || null,
          note: form.note.trim() || null,
          ...(form.wilayaId !== order.wilaya.id ? { wilayaId: form.wilayaId } : {}),
          ...(form.deliveryType !== order.deliveryType ? { deliveryType: form.deliveryType } : {}),
          ...(form.deliveryType === 'desk' && form.stopDeskId && (placeChanged || form.stopDeskId !== order.stopDeskId)
            ? { stopDeskId: form.stopDeskId }
            : {}),
          ...(itemsChanged ? { items: items.map((i) => ({ variantId: i.variantId as number, quantity: i.quantity })) } : {}),
        },
      });
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4 p-4 rounded-2xl bg-slate-50 border border-[#E5E9EA]">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Input label="Name" value={form.customerName} required onChange={(e) => setForm({ ...form, customerName: e.target.value })} />
        <Input label="Phone" value={form.phone} required onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-700">Wilaya</label>
          <select className={selectClass} value={form.wilayaId} onChange={(e) => setForm({ ...form, wilayaId: Number(e.target.value), stopDeskId: '' })}>
            {wilayas?.map((w) => <option key={w.id} value={w.id}>{w.id} · {w.nameFr}</option>)}
            {!wilayas && <option value={form.wilayaId}>{order.wilaya.nameFr}</option>}
          </select>
        </div>
        <Input label="Commune" value={form.commune} required onChange={(e) => setForm({ ...form, commune: e.target.value })} />
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-700">Delivery</label>
          <select className={selectClass} value={form.deliveryType} onChange={(e) => setForm({ ...form, deliveryType: e.target.value as 'home' | 'desk' })}>
            <option value="home">Home</option>
            <option value="desk">Stop desk</option>
          </select>
        </div>
        {form.deliveryType === 'desk' ? (
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">Stop desk{!placeChanged && order.stopDeskName ? ` (now: ${order.stopDeskName})` : ''}</label>
            <select className={selectClass} value={form.stopDeskId} onChange={(e) => setForm({ ...form, stopDeskId: e.target.value })}>
              <option value="">{desks ? 'Choose a stop desk' : 'Loading…'}</option>
              {desks?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
        ) : (
          <Input label="Address" value={form.address} required onChange={(e) => setForm({ ...form, address: e.target.value })} />
        )}
      </div>
      <Input label="Note" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
      <OrderItemsEditor items={items} onChange={setItems} heldBy={heldBy} />
      {(itemsChanged || placeChanged || form.phone !== order.phone || form.customerName !== order.customerName || form.commune !== order.commune) && order.trackingNumber && (
        <p className="text-xs text-amber-600">The carrier parcel ({order.trackingNumber}) will be cancelled and created again with these details.</p>
      )}
      {error && <p className="text-xs font-medium text-rose-500">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onDone}>Cancel</Button>
        <Button type="submit" size="sm" isLoading={update.isPending}>Save</Button>
      </div>
    </form>
  );
}

export function OrderModal({ orderId, onClose }: { orderId: number; onClose: () => void }) {
  const { data: order, isLoading } = useOrder(orderId);
  const setStatus = useSetOrderStatus();
  const [error, setError] = useState<string | null>(null);

  const move = async (status: OrderStatus) => {
    if (DANGER.includes(status) && !confirm(`${ACTION_LABEL[status]}? The units go back to the stock.`)) return;
    setError(null);
    try {
      await setStatus.mutateAsync({ id: orderId, status });
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const next = order ? NEXT_STATUSES[order.status] : [];
  const international = order?.phone.replace(/^0/, '213');

  return (
    <Modal title={`Order #${orderId}`} subtitle={order ? formatDateTime(order.createdAt) : undefined} onClose={onClose}>
      {isLoading || !order ? (
        <p className="text-xs text-slate-400 py-10 text-center">Loading order…</p>
      ) : (
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-3">
            <StatusBadge status={order.status} />
            {order.deliveredAt && <span className="text-xs text-slate-400">Delivered {formatDateTime(order.deliveredAt)}</span>}
          </div>

          {(
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Customer</p>
                <p className="font-bold text-slate-900">{order.customerName}</p>
                <p className="font-mono text-xs text-slate-600">{phoneLabel(order.phone)}</p>
                <div className="flex gap-2 pt-1">
                  <a href={`tel:${order.phone}`} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#E5E9EA] text-xs font-semibold text-slate-700 hover:bg-slate-50"><Phone className="w-3.5 h-3.5" />Call</a>
                  <a href={`https://wa.me/${international}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#E5E9EA] text-xs font-semibold text-slate-700 hover:bg-slate-50"><MessageCircle className="w-3.5 h-3.5" />WhatsApp</a>
                </div>
              </div>
              <div className="space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Delivery</p>
                <p className="font-semibold text-slate-900">{order.wilaya.id} · {order.wilaya.nameFr} — {order.commune}</p>
                <p className="text-xs text-slate-600">{order.deliveryType === 'home' ? `Home: ${order.address ?? ''}` : 'Stop desk (pickup)'}</p>
                {order.note && <p className="text-xs text-slate-500 italic pt-1">“{order.note}”</p>}
              </div>
            </div>
          )}

          {<table className="w-full text-left text-xs">
            <thead className="text-[10px] uppercase tracking-wider text-slate-400">
              <tr><th className="py-2 pr-3 font-bold w-0"><span className="sr-only">Image</span></th><th className="py-2 font-bold">Item</th><th className="py-2 font-bold">Price</th><th className="py-2 font-bold">Qty</th><th className="py-2 font-bold text-right">Total</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {order.items.map((item) => (
                <tr key={item.id}>
                  <td className="py-2 pr-3"><ProductThumb path={item.imagePath} /></td>
                  <td className="py-2">
                    <p className="font-semibold text-slate-900">{item.productName}</p>
                    <p className="text-slate-400">{item.sizeName} · {item.colorName}</p>
                  </td>
                  <td className="py-2 text-slate-600">{formatPrice(item.unitPrice)}</td>
                  <td className="py-2 text-slate-600">×{item.quantity}</td>
                  <td className="py-2 text-right font-semibold text-slate-900">{formatPrice(item.unitPrice * item.quantity)}</td>
                </tr>
              ))}
            </tbody>
          </table>}

          <dl className="space-y-1.5 text-sm border-t border-[#E5E9EA] pt-4">
            <div className="flex justify-between text-slate-600"><dt>Subtotal</dt><dd>{formatPrice(order.subtotal)}</dd></div>
            {order.discount > 0 && (
              <div className="flex justify-between text-[#1757DD]"><dt>Coupon <span className="font-mono">{order.couponCode}</span></dt><dd>−{formatPrice(order.discount)}</dd></div>
            )}
            <div className="flex justify-between text-slate-600"><dt>Delivery ({order.deliveryType === 'home' ? 'home' : 'stop desk'})</dt><dd>{formatPrice(order.deliveryFee)}</dd></div>
            <div className="flex justify-between font-bold text-slate-900 text-base"><dt>To collect (cash)</dt><dd>{formatPrice(order.total)}</dd></div>
          </dl>

          {order.earnedCoupon && (
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-slate-50 border border-[#E5E9EA]">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Coupon earned · {formatPrice(order.earnedCoupon.value)}</p>
                <p className="font-mono text-2xl font-bold tracking-[0.2em] text-slate-900 select-all">{order.earnedCoupon.code}</p>
                {order.earnedCoupon.status === 'waiting' && (
                  <p className="text-xs text-slate-500">Write it on the card in the parcel. It works once the order is delivered.</p>
                )}
              </div>
              <CouponStatusBadge status={order.earnedCoupon.status} />
            </div>
          )}

          {error && <p className="text-xs font-medium text-rose-500">{error}</p>}

          {next.length > 0 ? (
            <div className="flex flex-wrap justify-end gap-2 border-t border-[#E5E9EA] pt-4">
              {next.map((status) => (
                <Button key={status} variant={DANGER.includes(status) ? 'outline' : 'default'} isLoading={setStatus.isPending && setStatus.variables?.status === status}
                  className={DANGER.includes(status) ? 'text-rose-600 hover:bg-rose-50' : ''} onClick={() => move(status)}>
                  {DANGER.includes(status) ? <X className="w-4 h-4 mr-1" /> : <Check className="w-4 h-4 mr-1" />}
                  {ACTION_LABEL[status] ?? STATUS_LABEL[status]}
                </Button>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400 border-t border-[#E5E9EA] pt-4">This order is closed.</p>
          )}
        </div>
      )}
    </Modal>
  );
}

/** The edit form of one order, opened from its row. */
export function OrderEditModal({ orderId, onClose }: { orderId: number; onClose: () => void }) {
  const { data: order, isLoading } = useOrder(orderId);
  return (
    <Modal title={`Edit order #${orderId}`} onClose={onClose} maxWidth="max-w-3xl">
      {isLoading || !order ? (
        <p className="text-xs text-slate-400 py-10 text-center">Loading order…</p>
      ) : (
        <EditForm order={order} onDone={onClose} />
      )}
    </Modal>
  );
}
