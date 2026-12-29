'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Plus, RefreshCw } from 'lucide-react';
import { useProducts } from '@/features/products/hooks/use-products';
import { ProductTable } from '@/features/products/components/product-table';
import { ProductFiltersBar } from '@/features/products/components/product-filters';
import type { ProductFilters } from '@/features/products/services/products.api';
import { ProductStats } from '@/features/products/components/product-stats';
import { ProductModal } from '@/features/products/components/product-modal';

const PAGE_SIZE = 20;

function ProductsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [page, setPage] = useState(1);

  const [filters, setFilters] = useState<ProductFilters>({ sort: 'position' });
  const { data, isLoading, isError, refetch } = useProducts(page, PAGE_SIZE, filters);
  const filtered = Object.entries(filters).some(([k, v]) => k !== 'sort' && v !== undefined && v !== '');

  // /products?action=new opens an empty form, /products?edit=12 opens product 12.
  const editParam = Number(searchParams.get('edit'));
  const isNew = searchParams.get('action') === 'new';
  const editId = Number.isInteger(editParam) && editParam > 0 ? editParam : null;
  const isOpen = isNew || editId != null;

  const open = (query: string) => router.replace(`/products?${query}`);
  const close = () => router.replace('/products');

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Products Catalog</h1>
          <p className="text-xs text-slate-500 mt-1">
            Prices, variants, stock and images of every product.
          </p>
        </div>
        <div className="flex gap-2 self-start sm:self-auto">
          <button onClick={() => refetch()} title="Refresh" className="p-2.5 rounded-xl bg-white border border-[#E5E9EA] text-slate-600 hover:bg-slate-50 cursor-pointer">
            <RefreshCw className="w-4 h-4" />
          </button>
          <button onClick={() => open('action=new')} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1757DD] hover:bg-[#1348BE] text-white text-xs font-bold transition-all shadow-sm cursor-pointer">
            <Plus className="w-4 h-4" /> Add Product
          </button>
        </div>
      </div>

      <ProductFiltersBar value={filters} onChange={(f) => { setFilters(f); setPage(1); }} />

      {data && <ProductStats products={data.data} total={data.meta.total} />}

      {isLoading ? (
        <div className="flex items-center justify-center py-24 bg-white rounded-2xl border border-[#E5E9EA]">
          <div className="w-8 h-8 border-[3px] border-[#1757DD] border-t-transparent rounded-full animate-spin" />
          <span className="ml-3 text-slate-500 text-xs font-medium">Loading products…</span>
        </div>
      ) : isError || !data ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-rose-200 gap-3">
          <p className="text-rose-500 text-xs font-semibold">Failed to load the products. Is the backend running?</p>
          <button onClick={() => refetch()} className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer">
            Retry
          </button>
        </div>
      ) : (
        <ProductTable
          products={data.data}
          meta={data.meta}
          onEdit={(id) => open(`edit=${id}`)}
          onAddNew={() => open('action=new')}
          filtered={filtered}
          onPageChange={setPage}
        />
      )}

      <ProductModal key={editId ?? 'new'} isOpen={isOpen} productId={editId} onClose={close} />
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<div className="py-24 text-center text-xs text-slate-400">Loading…</div>}>
      <ProductsContent />
    </Suspense>
  );
}
