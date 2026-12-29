'use client';

import { useEffect, useState } from 'react';
import { Edit2, Trash2, ChevronLeft, ChevronRight, ChevronUp, ChevronDown, Eye, EyeOff } from 'lucide-react';
import type { Page, ProductListItem } from '@/lib/types';
import { ageRangeLabel, barcodeLabel, formatPrice } from '@/lib/format';
import { Badge } from '@/components/ui/badge';
import { ProductThumb } from '@/components/ui/product-thumb';
import { useDeleteProduct, useMoveProduct, useUpdateProduct } from '../hooks/use-products';
import { errorMessage } from '@/lib/api-client';

interface Props {
  products: ProductListItem[];
  meta: Page<ProductListItem>['meta'];
  onEdit: (id: number) => void;
  onAddNew: () => void;
  /** A filter is on: an empty list then means no match, not no products. */
  filtered?: boolean;
  onPageChange: (page: number) => void;
}

/** Place of a product in the store: type a number, or use the arrows to go one place up or down. */
function PositionCell({ id, position }: { id: number; position: number }) {
  const move = useMoveProduct();
  const [text, setText] = useState(String(position));
  useEffect(() => setText(String(position)), [position]);

  const go = async (to: number) => {
    // Past the last place, the backend puts the product last.
    const target = Math.max(Math.round(to), 1);
    if (!Number.isFinite(target) || target === position) return setText(String(position));
    try {
      await move.mutateAsync({ id, position: target });
    } catch (err) {
      setText(String(position));
      alert(errorMessage(err));
    }
  };

  const arrow = 'p-0.5 rounded text-slate-400 hover:text-[#1757DD] hover:bg-blue-50 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-400 cursor-pointer';
  return (
    <div className="flex items-center gap-1">
      <input
        type="number"
        min={1}
        value={text}
        disabled={move.isPending}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => go(Number(text))}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        aria-label="Position in the store"
        className="h-8 w-14 rounded-lg border border-[#E5E9EA] px-2 text-center text-xs font-bold text-slate-700 outline-none focus:border-[#1757DD]"
      />
      <div className="flex flex-col">
        <button type="button" title="Move up" disabled={move.isPending || position <= 1} onClick={() => go(position - 1)} className={arrow}>
          <ChevronUp className="w-3.5 h-3.5" />
        </button>
        <button type="button" title="Move down" disabled={move.isPending} onClick={() => go(position + 1)} className={arrow}>
          <ChevronDown className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

const GENDER = { boy: 'Boy', girl: 'Girl', unisex: 'Unisex' } as const;

export function ProductTable({ products, meta, onEdit, onAddNew, onPageChange, filtered }: Props) {
  const remove = useDeleteProduct();
  const update = useUpdateProduct();

  const onDelete = async (p: ProductListItem) => {
    if (!confirm(`Delete "${p.name}" with all its variants and images?`)) return;
    try {
      await remove.mutateAsync(p.id);
    } catch (err) {
      alert(errorMessage(err));
    }
  };

  if (products.length === 0 && filtered) {
    return (
      <div className="bg-white rounded-2xl border border-[#E5E9EA] py-20 text-center text-sm text-slate-500">
        No product matches these filters.
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-[#E5E9EA] py-20 text-center space-y-3">
        <p className="text-sm text-slate-500">No products yet.</p>
        <button onClick={onAddNew} className="px-4 py-2 rounded-xl bg-[#1757DD] text-white text-xs font-bold cursor-pointer">
          Add your first product
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-[#E5E9EA] shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-400">
            <tr>
              <th className="px-4 py-3 font-bold">Position</th>
              <th className="px-4 py-3 font-bold">Product</th>
              <th className="px-4 py-3 font-bold">Barcode</th>
              <th className="px-4 py-3 font-bold">Ages</th>
              <th className="px-4 py-3 font-bold">Price</th>
              <th className="px-4 py-3 font-bold">Stock</th>
              <th className="px-4 py-3 font-bold">Status</th>
              <th className="px-4 py-3 font-bold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {products.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50/60">
                <td className="px-4 py-3">
                  <PositionCell id={p.id} position={p.position} />
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <ProductThumb path={p.mainImage?.path} />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{p.name}</p>
                      <p className="text-[11px] text-slate-400">{GENDER[p.gender]}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 font-mono text-slate-500">{barcodeLabel(p.barcode)}</td>
                <td className="px-4 py-3 text-slate-600">{ageRangeLabel(p.ageRange)}</td>
                <td className="px-4 py-3">
                  <span className="font-bold text-[#1757DD]">{formatPrice(p.sellingPrice)}</span>
                  {p.oldPrice != null && (
                    <span className="ml-2 text-slate-400 line-through">{formatPrice(p.oldPrice)}</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <Badge variant={p.totalStock === 0 ? 'destructive' : p.totalStock < 5 ? 'warning' : 'default'}>
                    {p.totalStock} units
                  </Badge>
                </td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    title={p.isVisible ? 'Hide from store' : 'Show in store'}
                    onClick={() => update.mutate({ id: p.id, data: { isVisible: !p.isVisible } })}
                    className="cursor-pointer"
                  >
                    <Badge variant={p.isVisible ? 'success' : 'secondary'} className="gap-1">
                      {p.isVisible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                      {p.isVisible ? 'Visible' : 'Hidden'}
                    </Badge>
                  </button>
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    <button onClick={() => onEdit(p.id)} title="Edit" className="p-2 rounded-lg text-slate-400 hover:text-[#1757DD] hover:bg-blue-50 cursor-pointer">
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button onClick={() => onDelete(p)} title="Delete" className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between border-t border-[#E5E9EA] px-4 py-3 text-xs text-slate-500">
        <span>
          Page {meta.page} of {Math.max(meta.totalPages, 1)} · {meta.total} products
        </span>
        <div className="flex gap-1">
          <button disabled={meta.page <= 1} onClick={() => onPageChange(meta.page - 1)} className="p-2 rounded-lg border border-[#E5E9EA] disabled:opacity-40 cursor-pointer">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button disabled={meta.page >= meta.totalPages} onClick={() => onPageChange(meta.page + 1)} className="p-2 rounded-lg border border-[#E5E9EA] disabled:opacity-40 cursor-pointer">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
