'use client';

import { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useCategories } from '@/features/settings/hooks/use-settings';
import type { ProductFilters } from '../services/products.api';

interface Props {
  value: ProductFilters;
  onChange: (value: ProductFilters) => void;
}

const select =
  'h-9 rounded-xl border border-[#E5E9EA] bg-white px-3 text-xs text-slate-700 outline-none focus:border-[#1757DD] cursor-pointer';

export function ProductFiltersBar({ value, onChange }: Props) {
  const { data: categories = [] } = useCategories();
  const set = (patch: Partial<ProductFilters>) => onChange({ ...value, ...patch });
  // Wait for a pause in typing before asking the backend.
  const [text, setText] = useState(value.q ?? '');
  useEffect(() => {
    if (text === (value.q ?? '')) return;
    const timer = setTimeout(() => onChange({ ...value, q: text.trim() || undefined }), 300);
    return () => clearTimeout(timer);
  }, [text, value, onChange]);
  const active = Object.entries(value).some(([key, v]) => key !== 'sort' && v !== undefined && v !== '');

  return (
    <div className="flex flex-wrap items-center gap-2 bg-white rounded-2xl border border-[#E5E9EA] p-3">
      <div className="relative flex-1 min-w-[200px]">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Search by name or barcode…"
          className="h-9 w-full rounded-xl border border-[#E5E9EA] pl-9 pr-3 text-xs outline-none focus:border-[#1757DD]"
        />
      </div>
      <select
        className={select}
        value={value.categoryId ?? ''}
        onChange={(e) => set({ categoryId: e.target.value ? Number(e.target.value) : undefined })}
      >
        <option value="">All categories</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>{c.nameFr}</option>
        ))}
      </select>
      <select className={select} value={value.gender ?? ''} onChange={(e) => set({ gender: (e.target.value || undefined) as ProductFilters['gender'] })}>
        <option value="">All genders</option>
        <option value="boy">Boy</option>
        <option value="girl">Girl</option>
        <option value="unisex">Unisex</option>
      </select>
      <select className={select} value={value.stock ?? ''} onChange={(e) => set({ stock: (e.target.value || undefined) as ProductFilters['stock'] })}>
        <option value="">Any stock</option>
        <option value="in">In stock</option>
        <option value="out">Sold out</option>
      </select>
      <select
        className={select}
        value={value.visible === undefined ? '' : String(value.visible)}
        onChange={(e) => set({ visible: e.target.value === '' ? undefined : e.target.value === 'true' })}
      >
        <option value="">Visible or hidden</option>
        <option value="true">Visible</option>
        <option value="false">Hidden</option>
      </select>
      <select
        className={select}
        value={value.promo === undefined ? '' : String(value.promo)}
        onChange={(e) => set({ promo: e.target.value === '' ? undefined : e.target.value === 'true' })}
      >
        <option value="">Promo or not</option>
        <option value="true">On promotion</option>
        <option value="false">Not on promotion</option>
      </select>
      <select className={select} value={value.sort ?? 'position'} onChange={(e) => set({ sort: e.target.value as ProductFilters['sort'] })}>
        <option value="position">Store order</option>
        <option value="newest">Newest first</option>
        <option value="oldest">Oldest first</option>
        <option value="price_asc">Price: low to high</option>
        <option value="price_desc">Price: high to low</option>
        <option value="name_asc">Name: A to Z</option>
        <option value="name_desc">Name: Z to A</option>
      </select>
      {active && (
        <button
          onClick={() => { setText(''); onChange({ sort: value.sort }); }}
          className="inline-flex h-9 items-center gap-1 rounded-xl px-3 text-xs font-semibold text-slate-500 hover:bg-slate-100 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" /> Clear
        </button>
      )}
    </div>
  );
}
