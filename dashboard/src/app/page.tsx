'use client';

import Link from 'next/link';
import { ArrowUpRight, Boxes, Package, Plus, ShoppingBag, Wallet } from 'lucide-react';
import { CouponMetrics } from '@/features/coupons/coupon-metrics';
import { useProducts } from '@/features/products/hooks/use-products';
import { useStats } from '@/features/stats/use-stats';
import { StatusBadge } from '@/features/orders/status-badge';
import { useOrders } from '@/features/orders/use-orders';
import { formatDateTime, formatPrice, isoDay } from '@/lib/format';

function Stat({ label, value, icon: Icon, href }: { label: string; value: string | number; icon: typeof Package; href: string }) {
  return (
    <Link href={href} className="rounded-2xl bg-white border border-[#E5E9EA] p-5 shadow-sm hover:border-[#1757DD]/40 transition-colors">
      <div className="flex items-center justify-between text-slate-500 mb-2">
        <span className="text-xs font-semibold">{label}</span>
        <div className="w-8 h-8 rounded-lg bg-blue-50 text-[#1757DD] flex items-center justify-center"><Icon className="w-4 h-4" /></div>
      </div>
      <p className="text-3xl font-bold text-slate-900">{value}</p>
    </Link>
  );
}

export default function DashboardPage() {
  const stats = useStats({ from: isoDay(-29), to: isoDay() });
  const products = useProducts(1, 1);
  const recent = useOrders({ page: 1, pageSize: 6 });

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div className="rounded-3xl bg-gradient-to-r from-[#0A2629] to-[#123E43] text-white p-8 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Jardin Enfant Admin</h1>
          <p className="text-sm text-[#8EAEB2] mt-1.5 max-w-lg">
            {stats.data
              ? stats.data.pendingOrders > 0
                ? `${stats.data.pendingOrders} order${stats.data.pendingOrders > 1 ? 's' : ''} waiting for you.`
                : 'No order is waiting. All caught up.'
              : 'Orders, catalog, delivery and money in one place.'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/orders" className="flex items-center gap-2 px-5 py-3 rounded-xl bg-[#1757DD] hover:bg-[#1348BE] text-white text-xs font-bold shadow-sm">
            <ShoppingBag className="w-4 h-4" /> Open orders
          </Link>
          <Link href="/products?action=new" className="flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold border border-white/15">
            <Plus className="w-4 h-4" /> Add product
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
        <Stat label="Waiting orders" value={stats.data?.pendingOrders ?? '—'} icon={ShoppingBag} href="/orders" />
        <Stat label="Orders (30 days)" value={stats.data?.orders ?? '—'} icon={Boxes} href="/statistics" />
        <Stat label="Revenue (30 days)" value={stats.data ? formatPrice(stats.data.revenue) : '—'} icon={Wallet} href="/finance" />
        <Stat label="Products" value={products.data?.meta.total ?? '—'} icon={Package} href="/products" />
      </div>

      <CouponMetrics href="/coupons" />

      <div className="rounded-3xl bg-white border border-[#E5E9EA] p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">Latest orders</h2>
          <Link href="/orders" className="text-xs font-bold text-[#1757DD] hover:underline flex items-center gap-1">View all <ArrowUpRight className="w-3.5 h-3.5" /></Link>
        </div>
        {!recent.data || recent.data.data.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center">{recent.isLoading ? 'Loading…' : 'No orders yet.'}</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {recent.data.data.map((o) => (
              <Link key={o.id} href="/orders" className="py-3 flex items-center justify-between gap-3 hover:bg-slate-50/60 -mx-2 px-2 rounded-lg">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">#{o.id} · {o.customerName}</p>
                  <p className="text-xs text-slate-400">{o.wilaya.nameFr} · {formatDateTime(o.createdAt)}</p>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <StatusBadge status={o.status} />
                  <span className="text-sm font-bold text-[#1757DD]">{formatPrice(o.total)}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
