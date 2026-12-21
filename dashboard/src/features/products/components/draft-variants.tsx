'use client';

import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { sizeLabel } from '@/lib/format';
import { barcodeLabel } from '@/lib/format';
import type { Color, Size } from '@/lib/types';

export interface DraftVariant {
  /** Set for a variant that is already saved. Its size and color cannot change, only its stock. */
  id?: number;
  barcode?: number;
  sizeId: number;
  colorId: number;
  stock: number;
}

const MAX_VARIANTS = 999;

/** Pick several sizes and colors at once. Every combination becomes a variant. */
export function DraftVariants({
  colors,
  sizes,
  variants,
  onChange,
}: {
  colors: Color[];
  sizes: Size[];
  variants: DraftVariant[];
  onChange: (next: DraftVariant[]) => void;
}) {
  const [pickedSizes, setPickedSizes] = useState<number[]>([]);
  const [pickedColors, setPickedColors] = useState<number[]>([]);
  const [stock, setStock] = useState('0');

  // All sizes of one product share a unit (months or years). The backend enforces it.
  const unit = sizes.find((s) => s.id === variants[0]?.sizeId)?.unitName;
  const sorted = [...sizes].sort((a, b) => a.order - b.order);
  const toggle = (list: number[], id: number) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  const pickedUnits = new Set(pickedSizes.map((id) => sizes.find((s) => s.id === id)?.unitName));
  const mixesUnits = pickedUnits.size > 1 || (unit != null && pickedUnits.size === 1 && !pickedUnits.has(unit));

  const combos = pickedSizes.flatMap((sizeId) => pickedColors.map((colorId) => ({ sizeId, colorId })));
  const fresh = combos.filter((c) => !variants.some((v) => v.sizeId === c.sizeId && v.colorId === c.colorId));

  const add = () => {
    onChange([...variants, ...fresh.map((c) => ({ ...c, stock: Math.max(0, Number(stock) || 0) }))]);
    setPickedColors([]);
  };

  const chip = (active: boolean) =>
    `px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-all ${active ? 'bg-[#1757DD] border-[#1757DD] text-white' : 'bg-white border-[#E5E9EA] text-slate-700 hover:border-[#1757DD]/40'}`;

  const rows = [...variants]
    .map((v, index) => ({ v, index, size: sizes.find((s) => s.id === v.sizeId), color: colors.find((c) => c.id === v.colorId) }))
    .sort((a, b) => (a.size?.order ?? 0) - (b.size?.order ?? 0));

  return (
    <div className="space-y-5">
      <div className="space-y-3 p-4 rounded-2xl bg-slate-50 border border-[#E5E9EA]">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">1. Sizes</p>
          <div className="flex flex-wrap gap-1.5">
            {sorted.map((s) => (
              <button key={s.id} type="button" onClick={() => setPickedSizes(toggle(pickedSizes, s.id))} className={chip(pickedSizes.includes(s.id))}>
                {sizeLabel(s)}
              </button>
            ))}
            {sorted.length === 0 && <span className="text-xs text-slate-400">Create sizes in Settings first.</span>}
          </div>
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">2. Colors</p>
          <div className="flex flex-wrap gap-1.5">
            {colors.map((c) => (
              <button key={c.id} type="button" onClick={() => setPickedColors(toggle(pickedColors, c.id))} className={`${chip(pickedColors.includes(c.id))} flex items-center gap-1.5`}>
                <span className="w-3 h-3 rounded-full border border-black/10" style={{ background: c.hex }} />
                {c.nameFr}
              </button>
            ))}
            {colors.length === 0 && <span className="text-xs text-slate-400">Create colors in Settings first.</span>}
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">3. Stock each</p>
            <input type="number" min={0} value={stock} onChange={(e) => setStock(e.target.value)} className="h-9 w-24 rounded-lg border border-[#E5E9EA] px-2 text-xs focus:outline-none focus:border-[#1757DD]" />
          </div>
          <button type="button" disabled={fresh.length === 0 || mixesUnits || variants.length + fresh.length > MAX_VARIANTS} onClick={add}
            className="h-9 px-4 rounded-lg bg-[#1757DD] text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-40 cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> Add {fresh.length > 0 ? `${fresh.length} variant${fresh.length > 1 ? 's' : ''}` : 'variants'}
          </button>
        </div>
        {mixesUnits && <p className="text-xs font-medium text-rose-500">A product cannot mix sizes in months and in years.</p>}
      </div>

      {rows.length === 0 ? (
        <p className="text-xs text-slate-400 italic text-center py-4">No variants yet. A product needs at least one to be sold.</p>
      ) : (
        <table className="w-full text-left text-xs">
          <thead className="text-[10px] uppercase tracking-wider text-slate-400">
            <tr><th className="py-2 font-bold">Size</th><th className="py-2 font-bold">Color</th><th className="py-2 font-bold">Barcode</th><th className="py-2 font-bold">Stock</th><th /></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map(({ v, index, size, color }) => (
              <tr key={`${v.sizeId}-${v.colorId}`}>
                <td className="py-2 font-semibold text-slate-800">{size ? sizeLabel(size) : '—'}</td>
                <td className="py-2">
                  <span className="inline-flex items-center gap-2">
                    <span className="w-4 h-4 rounded border border-black/10" style={{ background: color?.hex }} />{color?.nameFr}
                  </span>
                </td>
                <td className="py-2 font-mono text-slate-500">{v.barcode ? barcodeLabel(v.barcode) : <span className="text-slate-400 italic font-sans">on save</span>}</td>
                <td className="py-2">
                  <input type="number" min={0} value={v.stock}
                    onChange={(e) => onChange(variants.map((x, i) => (i === index ? { ...x, stock: Math.max(0, Number(e.target.value) || 0) } : x)))}
                    className="h-8 w-20 rounded-lg border border-[#E5E9EA] px-2 text-xs focus:outline-none focus:border-[#1757DD]" />
                </td>
                <td className="py-2 text-right">
                  <button type="button" title="Remove" onClick={() => onChange(variants.filter((_, i) => i !== index))} className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
