'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useAllProducts, useProduct } from '@/features/products/hooks/use-products';
import { sizeLabel } from '@/lib/format';

/** One line of the order being edited. `productId` null: the product was deleted, the line can only be removed or kept. */
export interface DraftItem {
  key: number;
  productId: number | null;
  productName: string;
  variantId: number | null;
  /** Label kept from the order, for a line whose product is gone. */
  label: string;
  quantity: number;
}

const select =
  'h-9 w-full rounded-lg border border-[#E5E9EA] bg-white px-2 text-xs text-slate-800 focus:outline-none focus:border-[#1757DD]';

/** The variants of a product with their stock. `own` is what this order already holds of the variant: it is available to the edit. */
function VariantSelect({
  productId,
  value,
  onChange,
  heldBy,
}: {
  productId: number;
  value: number | null;
  onChange: (variantId: number) => void;
  heldBy: Map<number, number>;
}) {
  const { data: product, isLoading } = useProduct(productId);
  if (isLoading || !product) return <select className={select} disabled><option>Loading…</option></select>;
  return (
    <select className={select} value={value ?? ''} onChange={(e) => onChange(Number(e.target.value))}>
      {value == null && <option value="">Choose size · color</option>}
      {product.variants.map((v) => {
        const available = v.stock + (heldBy.get(v.id) ?? 0);
        return (
          <option key={v.id} value={v.id} disabled={available === 0 && v.id !== value}>
            {sizeLabel(v.size)} · {v.color.nameFr} ({available} in stock)
          </option>
        );
      })}
    </select>
  );
}

export function OrderItemsEditor({
  items,
  onChange,
  heldBy,
}: {
  items: DraftItem[];
  onChange: (items: DraftItem[]) => void;
  /** Units of each variant the order holds now: they count as available while editing. */
  heldBy: Map<number, number>;
}) {
  const { data: products } = useAllProducts();
  const patch = (key: number, data: Partial<DraftItem>) =>
    onChange(items.map((i) => (i.key === key ? { ...i, ...data } : i)));
  const nextKey = () => Math.max(0, ...items.map((i) => i.key)) + 1;

  return (
    <div className="space-y-2">
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Items</p>
      {items.map((item) => (
        <div key={item.key} className="grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_1.4fr_4.5rem_auto] gap-2 items-center">
          {item.productId == null ? (
            <>
              <p className="text-xs font-semibold text-slate-900">{item.productName}</p>
              <p className="text-xs text-slate-400">{item.label}</p>
            </>
          ) : (
            <>
              <select
                className={select}
                value={item.productId}
                onChange={(e) =>
                  patch(item.key, {
                    productId: Number(e.target.value),
                    productName: products?.find((p) => p.id === Number(e.target.value))?.name ?? item.productName,
                    variantId: null,
                  })
                }
              >
                {!products?.some((p) => p.id === item.productId) && <option value={item.productId}>{item.productName}</option>}
                {products?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <VariantSelect
                productId={item.productId}
                value={item.variantId}
                heldBy={heldBy}
                onChange={(variantId) => patch(item.key, { variantId })}
              />
            </>
          )}
          <input
            type="number" min={1} max={100} value={item.quantity} aria-label="Quantity"
            onChange={(e) => patch(item.key, { quantity: Math.max(1, Math.min(100, Number(e.target.value) || 1)) })}
            className={select}
          />
          <button
            type="button" aria-label="Remove item" disabled={items.length === 1}
            onClick={() => onChange(items.filter((i) => i.key !== item.key))}
            className="p-2 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer disabled:cursor-not-allowed"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() =>
          products?.[0] &&
          onChange([...items, { key: nextKey(), productId: products[0].id, productName: products[0].name, variantId: null, label: '', quantity: 1 }])
        }
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1757DD] hover:underline cursor-pointer"
      >
        <Plus className="w-3.5 h-3.5" /> Add an item
      </button>
      <p className="text-[11px] text-slate-400">Prices and offers are recalculated when you save. The stock is checked then.</p>
    </div>
  );
}
