'use client';

import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { formatPrice } from '@/lib/format';
import { imageUrl } from '@/lib/images';
import type { OfferInput, ProductListItem, ProductOffer } from '@/lib/types';
import { useAllProducts } from '../hooks/use-products';

/** One offer as typed. Numbers are strings while the admin types. */
export interface DraftOffer {
  key: string;
  linkedProductId: number | null;
  textFr: string;
  textAr: string;
  discountType: '' | 'percent' | 'amount';
  discountValue: string;
}

let counter = 0;
const newKey = () => `offer-${Date.now()}-${counter++}`;

export const emptyOffer = (): DraftOffer => ({
  key: newKey(),
  linkedProductId: null,
  textFr: '',
  textAr: '',
  discountType: '',
  discountValue: '',
});

export const offersOf = (list: ProductOffer[]): DraftOffer[] =>
  list.map((o) => ({
    key: `saved-${o.id}`,
    linkedProductId: o.linkedProductId,
    textFr: o.textFr,
    textAr: o.textAr,
    discountType: o.discountType ?? '',
    discountValue: o.discountValue != null ? String(o.discountValue) : '',
  }));

const discountError = (o: DraftOffer): string | null => {
  if (o.discountType === '') return null;
  if (!/^\d+$/.test(o.discountValue) || Number(o.discountValue) < 1) return 'Enter the discount as a whole number';
  if (o.discountType === 'percent' && Number(o.discountValue) > 99) return 'A percent is from 1 to 99';
  return null;
};

/** The first thing wrong with the offers, or null. */
export function offersProblem(offers: DraftOffer[], ownId?: number): string | null {
  for (const [i, o] of offers.entries()) {
    const n = `Offer ${i + 1}: `;
    if (o.linkedProductId == null) return `${n}choose a product`;
    if (o.linkedProductId === ownId) return `${n}a product cannot have an offer on itself`;
    if (!o.textFr.trim() || !o.textAr.trim()) return `${n}write the text in French and in Arabic`;
    const bad = discountError(o);
    if (bad) return n + bad.toLowerCase();
  }
  return null;
}

export const offersToSave = (offers: DraftOffer[]): OfferInput[] =>
  offers.flatMap((o) =>
    o.linkedProductId == null
      ? []
      : [
          {
            linkedProductId: o.linkedProductId,
            textFr: o.textFr.trim(),
            textAr: o.textAr.trim(),
            discountType: o.discountType === '' ? null : o.discountType,
            discountValue: o.discountType === '' ? null : Number(o.discountValue),
          },
        ],
  );

const input =
  'w-full px-3 py-2 rounded-lg bg-white border border-[#E5E9EA] text-slate-800 text-xs placeholder:text-slate-400 focus:outline-none focus:border-[#1757DD] focus:ring-1 focus:ring-[#1757DD]/20 transition-all';

/** The offers of a product: other products suggested on its page, with a text and an optional discount. */
export function DraftOffers({
  offers,
  onChange,
  ownId,
}: {
  offers: DraftOffer[];
  onChange: (next: DraftOffer[]) => void;
  /** The product being edited, which cannot be picked. */
  ownId?: number;
}) {
  const { data: products = [], isLoading } = useAllProducts();
  const byId = new Map(products.map((p) => [p.id, p]));

  const set = (key: string, patch: Partial<DraftOffer>) =>
    onChange(offers.map((o) => (o.key === key ? { ...o, ...patch } : o)));
  const move = (i: number, by: -1 | 1) => {
    const next = [...offers];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    onChange(next);
  };

  return (
    <div className="space-y-4">
      <p className="text-xs text-slate-500">
        Suggest other products on this product&apos;s page, with a text on top (for example “Complète sa tenue”). The store shows them one by one.
        A discount applies to the other product only while this one is in the cart, one piece for one piece, and never to a product on promotion.
      </p>

      {offers.length === 0 && <p className="text-xs text-slate-400">No offer yet.</p>}

      {offers.map((o, i) => {
        const linked = o.linkedProductId != null ? byId.get(o.linkedProductId) : undefined;
        return (
          <div key={o.key} className="rounded-xl border border-[#E5E9EA] p-4 space-y-3 bg-slate-50/50">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-slate-700">Offer {i + 1}</p>
              <div className="flex items-center gap-1">
                <button type="button" disabled={i === 0} onClick={() => move(i, -1)} title="Move up" className="p-1.5 rounded-lg text-slate-500 hover:bg-white disabled:opacity-30 cursor-pointer"><ArrowUp className="w-3.5 h-3.5" /></button>
                <button type="button" disabled={i === offers.length - 1} onClick={() => move(i, 1)} title="Move down" className="p-1.5 rounded-lg text-slate-500 hover:bg-white disabled:opacity-30 cursor-pointer"><ArrowDown className="w-3.5 h-3.5" /></button>
                <button type="button" onClick={() => onChange(offers.filter((x) => x.key !== o.key))} title="Remove" className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            </div>

            <ProductPicker
              products={products.filter((p) => p.id !== ownId)}
              loading={isLoading}
              selected={linked}
              selectedId={o.linkedProductId}
              onPick={(id) => set(o.key, { linkedProductId: id })}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Text (French)</label>
                <input type="text" maxLength={200} value={o.textFr} placeholder="Complète sa tenue" onChange={(e) => set(o.key, { textFr: e.target.value })} className={input} />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Text (Arabic)</label>
                <input type="text" dir="rtl" maxLength={200} value={o.textAr} placeholder="أكمل إطلالته" onChange={(e) => set(o.key, { textAr: e.target.value })} className={input} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:max-w-md">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Discount on that product</label>
                <select value={o.discountType} onChange={(e) => set(o.key, { discountType: e.target.value as DraftOffer['discountType'], discountValue: e.target.value === '' ? '' : o.discountValue })} className={input}>
                  <option value="">None, just a suggestion</option>
                  <option value="percent">Percent (%)</option>
                  <option value="amount">Amount (DA)</option>
                </select>
              </div>
              {o.discountType !== '' && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">{o.discountType === 'percent' ? 'Percent' : 'Amount in DA'}</label>
                  <input type="number" min={1} max={o.discountType === 'percent' ? 99 : undefined} step={1} inputMode="numeric" value={o.discountValue} onChange={(e) => set(o.key, { discountValue: e.target.value })} className={`${input} ${discountError(o) ? 'border-rose-500' : ''}`} />
                </div>
              )}
            </div>
            {linked && linked.oldPrice != null && linked.oldPrice > linked.sellingPrice && o.discountType !== '' && (
              <p className="text-[11px] text-amber-700">This product is on promotion: the discount is not given while it stays on promotion.</p>
            )}
          </div>
        );
      })}

      <button type="button" onClick={() => onChange([...offers, emptyOffer()])} className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-dashed border-[#1757DD]/50 text-[#1757DD] text-xs font-bold hover:bg-blue-50 cursor-pointer">
        <Plus className="w-3.5 h-3.5" /> Add an offer
      </button>
    </div>
  );
}

function ProductPicker({
  products,
  loading,
  selected,
  selectedId,
  onPick,
}: {
  products: ProductListItem[];
  loading: boolean;
  selected: ProductListItem | undefined;
  selectedId: number | null;
  onPick: (id: number) => void;
}) {
  const [open, setOpen] = useState(selectedId == null);
  const [q, setQ] = useState('');
  const matches = products.filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 30);

  if (!open && selectedId != null) {
    return (
      <div className="flex items-center gap-3 p-2 rounded-lg bg-white border border-[#E5E9EA]">
        <Thumb p={selected} />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-slate-800 truncate">{selected?.name ?? `Product #${selectedId}`}</p>
          {selected && <p className="text-[11px] text-slate-500">{formatPrice(selected.sellingPrice)}</p>}
        </div>
        <button type="button" onClick={() => setOpen(true)} className="text-[11px] font-bold text-[#1757DD] cursor-pointer">Change</button>
      </div>
    );
  }
  return (
    <div className="rounded-lg bg-white border border-[#E5E9EA] p-2 space-y-2">
      <input type="search" autoFocus={selectedId == null} placeholder="Search a product by name…" value={q} onChange={(e) => setQ(e.target.value)} className={input} />
      <div className="max-h-48 overflow-y-auto space-y-1">
        {loading && <p className="text-xs text-slate-400 px-1">Loading…</p>}
        {!loading && matches.length === 0 && <p className="text-xs text-slate-400 px-1">No product found.</p>}
        {matches.map((p) => (
          <button key={p.id} type="button" onClick={() => { onPick(p.id); setOpen(false); setQ(''); }} className="w-full flex items-center gap-3 p-1.5 rounded-lg hover:bg-slate-50 text-left cursor-pointer">
            <Thumb p={p} />
            <span className="min-w-0 flex-1 text-xs font-semibold text-slate-800 truncate">{p.name}</span>
            <span className="text-[11px] text-slate-500">{formatPrice(p.sellingPrice)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Thumb({ p }: { p: ProductListItem | undefined }) {
  const src = p?.mainImage ? imageUrl(p.mainImage.path, 80) : null;
  return (
    <span className="block w-9 h-9 rounded-md bg-slate-100 overflow-hidden shrink-0">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src && <img src={src} alt="" className="w-full h-full object-cover" />}
    </span>
  );
}
