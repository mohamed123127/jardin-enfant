'use client';

import { useState } from 'react';
import { DeliveryManager } from '@/features/settings/components/delivery-manager';
import { Calculator, LayoutGrid, Palette, Ruler, Sliders, Tags, Ticket, Truck } from 'lucide-react';
import { GroupsManager } from '@/features/settings/components/groups-manager';
import { CategoriesManager } from '@/features/settings/components/categories-manager';
import { ColorsManager } from '@/features/settings/components/colors-manager';
import { PricingDefaults } from '@/features/settings/components/pricing-defaults';
import { CouponsSwitch } from '@/features/settings/components/coupons-switch';
import { SizesManager } from '@/features/settings/components/sizes-manager';

const TABS = [
  { id: 'colors', label: 'Colors', icon: Palette },
  { id: 'categories', label: 'Categories', icon: Tags },
  { id: 'groups', label: 'Home groups', icon: LayoutGrid },
  { id: 'sizes', label: 'Sizes', icon: Ruler },
  { id: 'delivery', label: 'Delivery fees', icon: Truck },
  { id: 'pricing', label: 'Pricing', icon: Calculator },
  { id: 'coupons', label: 'Coupons', icon: Ticket },
] as const;

export default function SettingsPage() {
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('colors');

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
          <Sliders className="w-6 h-6 text-[#1757DD]" />
          Catalog Settings
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          The colors, categories and sizes a product can use, the delivery fee of each wilaya, pricing defaults and coupons.
        </p>
      </div>

      <div className="flex border-b border-[#E5E9EA] gap-6">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`pb-3 text-sm font-semibold flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
              tab === id ? 'border-[#1757DD] text-[#1757DD]' : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-3xl border border-[#E5E9EA] p-6 shadow-sm">
        {tab === 'colors' && <ColorsManager />}
        {tab === 'categories' && <CategoriesManager />}
        {tab === 'groups' && <GroupsManager />}
        {tab === 'sizes' && <SizesManager />}
        {tab === 'delivery' && <DeliveryManager />}
        {tab === 'pricing' && <PricingDefaults />}
        {tab === 'coupons' && <CouponsSwitch />}
      </div>
    </div>
  );
}
