'use client';

import { Edit2, Trash2, ChevronLeft, ChevronRight, Eye, EyeOff } from 'lucide-react';
import type { Page, ProductListItem } from '@/lib/types';
import { ageRangeLabel, barcodeLabel, formatPrice } from '@/lib/format';
import { Badge } from '@/components/ui/badge';
import { ProductThumb } from '@/components/ui/product-thumb';
import { useDeleteProduct, useUpdateProduct } from '../hooks/use-products';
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
