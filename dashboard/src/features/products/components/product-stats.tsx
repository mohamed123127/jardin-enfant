import type { ProductListItem } from '@/lib/types';
import { formatPrice } from '@/lib/format';
import { Package, Boxes, Eye, Coins } from 'lucide-react';

export function ProductStats({ products, total }: { products: ProductListItem[]; total: number }) {
  const visible = products.filter((p) => p.isVisible).length;
  const units = products.reduce((sum, p) => sum + p.totalStock, 0);
  const value = products.reduce((sum, p) => sum + p.totalStock * p.sellingPrice, 0);

  const stats = [
    { label: 'Total Products', value: total, icon: Package },
    { label: 'Visible in Store', value: visible, icon: Eye },
    { label: 'Units in Stock', value: units.toLocaleString(), icon: Boxes },
    { label: 'Retail Value', value: formatPrice(value), icon: Coins },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {stats.map(({ label, value, icon: Icon }) => (
        <div key={label} className="rounded-2xl bg-white border border-[#E5E9EA] p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 mb-1">{label}</p>
            <p className="text-2xl font-bold text-slate-900 tracking-tight">{value}</p>
          </div>
          <div className="w-11 h-11 rounded-xl border flex items-center justify-center bg-blue-50 text-[#1757DD] border-blue-100">
            <Icon className="w-5 h-5" />
          </div>
        </div>
      ))}
    </div>
  );
}
