'use client';

import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { errorMessage } from '@/lib/api-client';
import type { AppSettings, Currency, PriceMode } from '@/lib/types';
import { useAppSettings, useUpdateAppSettings } from '../hooks/use-settings';

const CURRENCIES: Currency[] = ['DA', 'USD', 'EUR', 'RMB'];
const MODES: { id: PriceMode; label: string }[] = [
  { id: 'manual', label: 'Manual' },
  { id: 'percentage', label: 'Margin %' },
  { id: 'multiplier', label: 'Multiplier' },
  { id: 'formula', label: 'Formula' },
];

const select =
  'flex h-10 w-full rounded-xl border border-[#E5E9EA] bg-white px-3.5 text-sm text-slate-800 focus:outline-none focus:border-[#1757DD] focus:ring-2 focus:ring-[#1757DD]/15';

type Form = Record<'rateUsd' | 'rateEur' | 'rateRmb' | 'defaultShipping' | 'defaultOtherFees' | 'defaultMargin' | 'defaultMultiplier' | 'defaultFormula', string> &
  Pick<AppSettings, 'defaultCurrency' | 'defaultMode'>;

const toForm = (s: AppSettings): Form => ({
  rateUsd: String(s.rateUsd),
  rateEur: String(s.rateEur),
  rateRmb: String(s.rateRmb),
  defaultShipping: String(s.defaultShipping),
  defaultOtherFees: String(s.defaultOtherFees),
  defaultCurrency: s.defaultCurrency,
  defaultMode: s.defaultMode,
  defaultMargin: String(s.defaultMargin),
  defaultMultiplier: String(s.defaultMultiplier),
  defaultFormula: s.defaultFormula,
});

function PricingForm({ settings }: { settings: AppSettings }) {
  const update = useUpdateAppSettings();
  const [form, setForm] = useState<Form>(() => toForm(settings));
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const set = <K extends keyof Form>(key: K, value: Form[K]) => {
    setSaved(false);
    setForm((f) => ({ ...f, [key]: value }));
  };

  const save = async () => {
    setError(null);
    const num = (v: string) => Number(v);
    const ints = [form.defaultShipping, form.defaultOtherFees];
    const rates = [form.rateUsd, form.rateEur, form.rateRmb, form.defaultMultiplier];
    if (ints.some((v) => v === '' || !Number.isInteger(num(v)) || num(v) < 0)) return setError('Shipping and other fees are whole amounts in DA, 0 or more.');
    if (rates.some((v) => !(num(v) > 0))) return setError('Exchange rates and the multiplier must be more than 0.');
    if (form.defaultMargin === '' || num(form.defaultMargin) < 0) return setError('The margin is 0 or more.');
    try {
      await update.mutateAsync({
        rateUsd: num(form.rateUsd),
        rateEur: num(form.rateEur),
        rateRmb: num(form.rateRmb),
        defaultShipping: num(form.defaultShipping),
        defaultOtherFees: num(form.defaultOtherFees),
        defaultCurrency: form.defaultCurrency,
        defaultMode: form.defaultMode,
        defaultMargin: num(form.defaultMargin),
        defaultMultiplier: num(form.defaultMultiplier),
        defaultFormula: form.defaultFormula.trim(),
      });
      setSaved(true);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <p className="text-xs text-slate-500">
        A new product starts from these values. You can still change everything on the product itself, and existing products keep theirs.
      </p>

      <section className="space-y-3">
        <h3 className="text-sm font-bold text-slate-800">Exchange rates (DA)</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input label="1 USD =" type="number" min={0} step={0.01} value={form.rateUsd} onChange={(e) => set('rateUsd', e.target.value)} />
          <Input label="1 EUR =" type="number" min={0} step={0.01} value={form.rateEur} onChange={(e) => set('rateEur', e.target.value)} />
          <Input label="1 RMB =" type="number" min={0} step={0.01} value={form.rateRmb} onChange={(e) => set('rateRmb', e.target.value)} />
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-bold text-slate-800">Cost</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="default-currency" className="block text-xs font-semibold text-slate-700">Cost currency</label>
            <select id="default-currency" className={select} value={form.defaultCurrency} onChange={(e) => set('defaultCurrency', e.target.value as Currency)}>
              {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <Input label="Shipping (DA)" type="number" min={0} step={1} value={form.defaultShipping} onChange={(e) => set('defaultShipping', e.target.value)} />
          <Input label="Other fees (DA)" type="number" min={0} step={1} value={form.defaultOtherFees} onChange={(e) => set('defaultOtherFees', e.target.value)} />
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-bold text-slate-800">Selling price</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="default-mode" className="block text-xs font-semibold text-slate-700">Mode</label>
            <select id="default-mode" className={select} value={form.defaultMode} onChange={(e) => set('defaultMode', e.target.value as PriceMode)}>
              {MODES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
          </div>
          <Input label="Margin (%)" type="number" min={0} step={0.1} value={form.defaultMargin} onChange={(e) => set('defaultMargin', e.target.value)} />
          <Input label="Multiplier" type="number" min={0} step={0.05} value={form.defaultMultiplier} onChange={(e) => set('defaultMultiplier', e.target.value)} />
        </div>
        <Input
          label="Formula (uses cost, shipping, other, total)" placeholder="e.g. cost * 1.6 + shipping" maxLength={500} spellCheck={false}
          className="font-mono" value={form.defaultFormula} onChange={(e) => set('defaultFormula', e.target.value)}
        />
      </section>

      {error && <p className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">{error}</p>}
      <div className="flex items-center gap-3">
        <Button type="button" onClick={save} disabled={update.isPending}>{update.isPending ? 'Saving…' : 'Save defaults'}</Button>
        {saved && <span className="text-xs font-medium text-emerald-600">Saved</span>}
      </div>
    </div>
  );
}

/** The shared pricing defaults a new product starts from. */
export function PricingDefaults() {
  const { data, isLoading, error } = useAppSettings();
  if (isLoading) return <p className="text-xs text-slate-400">Loading…</p>;
  if (!data) return <p className="text-xs text-rose-600">{errorMessage(error)}</p>;
  return <PricingForm settings={data} />;
}
