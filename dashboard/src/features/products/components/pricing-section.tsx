'use client';

import { useMemo, useState } from 'react';
import { Calculator, FlaskConical, Hash, Percent } from 'lucide-react';

import type { AppSettings, Currency, PriceMode as Mode } from '@/lib/types';

export type { Currency };

export interface PricingState {
  costAmount: string;
  costCurrency: Currency;
  exchangeRate: string;
  shipping: string;
  otherFees: string;
  sellingPrice: string;
  oldPrice: string;
}

export const EMPTY_PRICING: PricingState = {
  costAmount: '',
  costCurrency: 'DA',
  exchangeRate: '1',
  shipping: '',
  otherFees: '',
  sellingPrice: '',
  oldPrice: '',
};

/** What a new product's pricing starts from: the shared defaults of the Settings page. */
export const pricingFromSettings = (d: AppSettings): PricingState => ({
  ...EMPTY_PRICING,
  costCurrency: d.defaultCurrency,
  exchangeRate: String(rateOf(d, d.defaultCurrency)),
  shipping: d.defaultShipping ? String(d.defaultShipping) : '',
  otherFees: d.defaultOtherFees ? String(d.defaultOtherFees) : '',
});

function rateOf(d: AppSettings, c: Currency) {
  return c === 'USD' ? d.rateUsd : c === 'EUR' ? d.rateEur : c === 'RMB' ? d.rateRmb : 1;
}

const CURRENCIES: Currency[] = ['DA', 'USD', 'EUR', 'RMB'];
const MULTIPLIERS = [1.2, 1.3, 1.5, 1.6, 1.8, 2, 2.5, 3];
const MODES: { id: Mode; label: string; icon: React.ReactNode }[] = [
  { id: 'manual', label: 'Manual', icon: <Hash className="w-3 h-3" /> },
  { id: 'percentage', label: 'Margin %', icon: <Percent className="w-3 h-3" /> },
  { id: 'multiplier', label: 'Multiplier', icon: <Calculator className="w-3 h-3" /> },
  { id: 'formula', label: 'Formula', icon: <FlaskConical className="w-3 h-3" /> },
];

const n = (value: string) => parseFloat(value) || 0;

/** Raw cost converted to DA, before shipping and other fees. */
export const rawCostDA = (s: PricingState) =>
  s.costCurrency === 'DA' ? n(s.costAmount) : n(s.costAmount) * (n(s.exchangeRate) || 1);

/** What the backend stores as purchasePrice: whole DA. */
export const purchasePriceOf = (s: PricingState) =>
  Math.round(rawCostDA(s) + n(s.shipping) + n(s.otherFees));

function evalFormula(formula: string, vars: Record<string, number>) {
  let expr = formula.replace(/,/g, '.');
  for (const [k, v] of Object.entries(vars)) expr = expr.replace(new RegExp(`\\b${k}\\b`, 'g'), String(v));
  if (!/^[\d\s+\-*/.()]+$/.test(expr)) return { result: null, error: 'Unknown variable or invalid character' };
  try {
    const result = new Function(`return (${expr})`)() as number;
    if (!Number.isFinite(result)) return { result: null, error: 'Result is not a valid number' };
    return { result: Math.round(result), error: null };
  } catch {
    return { result: null, error: 'Invalid formula syntax' };
  }
}

const input =
  'w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E5E9EA] text-slate-800 text-xs placeholder:text-slate-400 focus:outline-none focus:border-[#1757DD] focus:ring-1 focus:ring-[#1757DD]/20 transition-all';
const label = 'block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1';

export function PricingSection({
  state,
  onChange,
  defaults,
}: {
  state: PricingState;
  onChange: (next: PricingState) => void;
  /** Set for a new product only: the rates and the mode to start from. */
  defaults?: AppSettings;
}) {
  const [mode, setMode] = useState<Mode>(defaults?.defaultMode ?? 'manual');
  const [marginPct, setMarginPct] = useState(defaults?.defaultMargin ? String(defaults.defaultMargin) : '');
  const [multiplier, setMultiplier] = useState<number | null>(defaults?.defaultMultiplier ?? null);
  const [formula, setFormula] = useState(defaults?.defaultFormula ?? '');

  const multipliers =
    defaults && !MULTIPLIERS.includes(defaults.defaultMultiplier)
      ? [...MULTIPLIERS, defaults.defaultMultiplier].sort((a, b) => a - b)
      : MULTIPLIERS;
  const set = (key: keyof PricingState, value: string) => onChange({ ...state, [key]: value });
  const setSelling = (value: number) => onChange({ ...state, sellingPrice: String(Math.round(value)) });

  const cost = purchasePriceOf(state);
  const selling = n(state.sellingPrice);
  const profit = selling - cost;
  const margin = cost > 0 ? (profit / cost) * 100 : 0;
  const oldPriceBad = state.oldPrice !== '' && n(state.oldPrice) <= selling;

  const vars = { cost: rawCostDA(state), shipping: n(state.shipping), other: n(state.otherFees), total: cost };
  const formulaResult = useMemo(
    () => (formula.trim() ? evalFormula(formula, vars) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [formula, state.costAmount, state.costCurrency, state.exchangeRate, state.shipping, state.otherFees],
  );

  return (
    <div className="space-y-4">
      {/* Cost */}
      <div className="border border-[#E5E9EA] rounded-xl bg-white overflow-hidden">
        <div className="px-3 py-2 bg-slate-50 border-b border-[#E5E9EA] text-[10px] font-bold text-slate-500 uppercase tracking-wider">
          Cost price
        </div>
        <div className="p-3 space-y-3">
          <div className="grid grid-cols-[1fr_auto] gap-2 items-end">
            <div>
              <label className={label}>Amount</label>
              <input type="number" min={0} step={0.01} placeholder="0" value={state.costAmount} onChange={(e) => set('costAmount', e.target.value)} className={input} />
            </div>
            <div>
              <label className={label}>Currency</label>
              <select
                value={state.costCurrency}
                onChange={(e) =>
                  onChange({
                    ...state,
                    costCurrency: e.target.value as Currency,
                    exchangeRate: defaults ? String(rateOf(defaults, e.target.value as Currency)) : e.target.value === 'DA' ? '1' : state.exchangeRate,
                  })
                }
                className={`${input} font-semibold`}
              >
                {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
          </div>
          {state.costCurrency !== 'DA' && (
            <div>
              <label className={label}>Exchange rate — 1 {state.costCurrency} = ? DA</label>
              <input type="number" min={0} step={0.0001} placeholder="e.g. 219.5" value={state.exchangeRate} onChange={(e) => set('exchangeRate', e.target.value)} className={input} />
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={label}>Shipping (DA)</label>
              <input type="number" min={0} placeholder="0" value={state.shipping} onChange={(e) => set('shipping', e.target.value)} className={input} />
            </div>
            <div>
              <label className={label}>Other fees (DA)</label>
              <input type="number" min={0} placeholder="0" value={state.otherFees} onChange={(e) => set('otherFees', e.target.value)} className={input} />
            </div>
          </div>
          <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 border border-[#E5E9EA]">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Purchase price</span>
            <span className="text-sm font-bold text-slate-900 font-mono tabular-nums">{cost.toLocaleString('fr-DZ')} DA</span>
          </div>
        </div>
      </div>

      {/* Selling */}
      <div className="border border-[#E5E9EA] rounded-xl bg-white overflow-hidden">
        <div className="px-3 py-2 bg-slate-50 border-b border-[#E5E9EA] flex items-center gap-2 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
          <Calculator className="w-3.5 h-3.5 text-[#1757DD]" /> Selling price
        </div>
        <div className="p-3 space-y-3">
          <div className="flex gap-1 p-0.5 bg-slate-100 rounded-lg">
            {MODES.map((m) => (
              <button key={m.id} type="button" onClick={() => setMode(m.id)}
                className={`flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${mode === m.id ? 'bg-white text-[#1757DD] shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
                {m.icon}<span className="hidden sm:inline">{m.label}</span>
              </button>
            ))}
          </div>

          {mode === 'percentage' && (
            <div className="space-y-1">
              <label className={label}>Margin % — selling = cost × (1 + margin/100)</label>
              <div className="flex gap-2">
                <input type="number" min={0} step={0.1} placeholder="e.g. 60" value={marginPct} onChange={(e) => setMarginPct(e.target.value)} className={input} />
                <button type="button" disabled={!marginPct || cost === 0} onClick={() => setSelling(cost * (1 + n(marginPct) / 100))}
                  className="px-3 py-1.5 rounded-lg bg-[#1757DD] text-white text-xs font-semibold disabled:opacity-40 cursor-pointer">Apply</button>
              </div>
            </div>
          )}

          {mode === 'multiplier' && (
            <div className="grid grid-cols-4 gap-1.5">
              {multipliers.map((m) => (
                <button key={m} type="button" disabled={cost === 0} onClick={() => { setMultiplier(m); setSelling(cost * m); }}
                  className={`flex flex-col items-center px-2 py-1.5 rounded-lg border text-xs font-semibold disabled:opacity-40 cursor-pointer ${multiplier === m ? 'bg-[#1757DD] border-[#1757DD] text-white' : 'bg-white border-[#E5E9EA] text-slate-700 hover:border-[#1757DD]/40'}`}>
                  <span>×{m}</span>
                  {cost > 0 && <span className="text-[9px] font-normal opacity-70">{Math.round(cost * m)} DA</span>}
                </button>
              ))}
            </div>
          )}

          {mode === 'formula' && (
            <div className="space-y-2">
              <div className="p-2 rounded-lg bg-slate-50 border border-[#E5E9EA] text-[10px] text-slate-500 grid grid-cols-2 gap-x-4">
                {Object.entries(vars).map(([k, v]) => (
                  <div key={k} className="flex justify-between"><code className="font-bold text-[#1757DD]">{k}</code><span className="font-mono">{v.toFixed(0)}</span></div>
                ))}
              </div>
              <input type="text" spellCheck={false} placeholder="e.g. cost * 1.6 + shipping + 2500" value={formula} onChange={(e) => setFormula(e.target.value)} className={`${input} font-mono`} />
              {formulaResult && (
                <div className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs ${formulaResult.error ? 'bg-rose-50 border-rose-200 text-rose-600' : 'bg-blue-50 border-blue-200/80 text-[#1757DD]'}`}>
                  {formulaResult.error ? <span>⚠ {formulaResult.error}</span> : <><span>Preview</span><b className="font-mono">{formulaResult.result} DA</b></>}
                </div>
              )}
              <button type="button" disabled={!formulaResult || formulaResult.result === null} onClick={() => formulaResult?.result != null && setSelling(formulaResult.result)}
                className="w-full py-1.5 rounded-lg bg-[#1757DD] text-white text-xs font-semibold disabled:opacity-40 cursor-pointer">Apply formula result</button>
            </div>
          )}

          <div className="pt-1 border-t border-[#E5E9EA] grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={label}>Final selling price (DA) <span className="text-rose-500">*</span></label>
              <input type="number" min={0} step={1} placeholder="0" value={state.sellingPrice} onChange={(e) => set('sellingPrice', e.target.value)} className={`${input} text-sm font-bold`} />
            </div>
            <div>
              <label className={label}>Old price (DA, optional)</label>
              <input type="number" min={0} step={1} placeholder="Crossed-out price" value={state.oldPrice} onChange={(e) => set('oldPrice', e.target.value)} className={`${input} ${oldPriceBad ? 'border-rose-500' : ''}`} />
              {oldPriceBad && <p className="text-[10px] text-rose-500 mt-0.5">Must be higher than the selling price.</p>}
            </div>
          </div>

          {selling > 0 && cost > 0 && (
            <div className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs ${profit >= 0 ? 'bg-blue-50 border-blue-200/80 text-[#1757DD]' : 'bg-rose-50 border-rose-200/80 text-rose-600'}`}>
              <span className="font-semibold">{profit >= 0 ? 'Profit per unit' : '⚠ Loss per unit'}</span>
              <span className="font-bold font-mono">{profit.toLocaleString('fr-DZ')} DA ({margin.toFixed(0)}%)</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
