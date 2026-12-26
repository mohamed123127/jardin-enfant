'use client';

import { sizeLabel } from '@/lib/format';
import type { Size, SizeMeasurement } from '@/lib/types';

/** What is typed for one size, in cm. An empty string is not filled. */
export interface DraftMeasure {
  shirtLength: string;
  sleeveLength: string;
  pantsLength: string;
  chestWidth: string;
}

export type DraftMeasures = Record<number, DraftMeasure>;

const KEYS = ['shirtLength', 'sleeveLength', 'pantsLength', 'chestWidth'] as const;
type Key = (typeof KEYS)[number];
const LABELS: Record<Key, string> = {
  shirtLength: 'Shirt length',
  sleeveLength: 'Sleeve length',
  pantsLength: 'Pants length',
  chestWidth: 'Chest width',
};
/** A dress is measured by its chest width, sleeve and length, in this order. */
const DRESS_KEYS: readonly Key[] = ['chestWidth', 'sleeveLength', 'shirtLength'];
const DRESS_LABELS: Partial<Record<Key, string>> = { shirtLength: 'Dress length' };
const OTHER_KEYS: readonly Key[] = ['shirtLength', 'sleeveLength', 'pantsLength'];

/** True for a category named "Robes" (French) or its Arabic names, as the store reads it. */
export const isDressCategory = (c: { nameFr: string; nameAr: string }) =>
  /^\s*robes?\s*$/i.test(c.nameFr) || /^\s*(فساتين|فستان|روب|روبة|روبات)\s*$/.test(c.nameAr);

export const measuresOf = (list: SizeMeasurement[]): DraftMeasures =>
  Object.fromEntries(
    list.map((m) => [
      m.sizeId,
      {
        shirtLength: m.shirtLength != null ? String(m.shirtLength) : '',
        sleeveLength: m.sleeveLength != null ? String(m.sleeveLength) : '',
        pantsLength: m.pantsLength != null ? String(m.pantsLength) : '',
        chestWidth: m.chestWidth != null ? String(m.chestWidth) : '',
      },
    ]),
  );

const valid = (v: string) => v === '' || (/^\d+(\.\d)?$/.test(v) && Number(v) >= 0.1 && Number(v) <= 300);

/** True when every typed value is a number of cm from 0.1 to 300, one decimal at most. */
export const measuresValid = (measures: DraftMeasures, sizeIds: number[]) =>
  sizeIds.every((id) => KEYS.every((k) => valid(measures[id]?.[k] ?? '')));

/** The measurements to save: only the sizes the product has, and only those with a value. */
export function measurementsToSave(measures: DraftMeasures, sizeIds: number[]): SizeMeasurement[] {
  const num = (v: string | undefined) => (v ? Number(v) : null);
  return sizeIds.flatMap((sizeId) => {
    const m = measures[sizeId];
    if (!m) return [];
    const out = { sizeId, shirtLength: num(m.shirtLength), sleeveLength: num(m.sleeveLength), pantsLength: num(m.pantsLength), chestWidth: num(m.chestWidth) };
    return out.shirtLength || out.sleeveLength || out.pantsLength || out.chestWidth ? [out] : [];
  });
}

const cell =
  'w-full px-2.5 py-1.5 rounded-lg bg-white border text-slate-800 text-xs placeholder:text-slate-400 focus:outline-none focus:border-[#1757DD] focus:ring-1 focus:ring-[#1757DD]/20 transition-all';

/** One row per size the product has, three optional measurements in cm. */
export function DraftMeasurements({
  sizes,
  sizeIds,
  measures,
  onChange,
  isDress = false,
}: {
  sizes: Size[];
  sizeIds: number[];
  measures: DraftMeasures;
  onChange: (next: DraftMeasures) => void;
  isDress?: boolean;
}) {
  const keys = isDress ? DRESS_KEYS : OTHER_KEYS;
  const labelOf = (k: Key) => (isDress ? DRESS_LABELS[k] : undefined) ?? LABELS[k];
  const rows = sizes.filter((s) => sizeIds.includes(s.id)).sort((a, b) => a.order - b.order);

  if (rows.length === 0) {
    return <p className="text-xs text-slate-400">Add variants first: measurements are given for each size of the product.</p>;
  }

  const set = (sizeId: number, key: Key, value: string) =>
    onChange({
      ...measures,
      [sizeId]: { ...(measures[sizeId] ?? { shirtLength: '', sleeveLength: '', pantsLength: '', chestWidth: '' }), [key]: value },
    });

  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500">
        Optional, in cm, for each size (the same for every color). The store shows them on the product page when any are filled.
      </p>
      <div className="border border-[#E5E9EA] rounded-xl overflow-hidden">
        <div className="grid grid-cols-[5rem_1fr_1fr_1fr] gap-2 px-3 py-2 bg-slate-50 border-b border-[#E5E9EA] text-[10px] font-bold text-slate-500 uppercase tracking-wider">
          <span>Size</span>
          {keys.map((k) => <span key={k}>{labelOf(k)} (cm)</span>)}
        </div>
        {rows.map((size) => (
          <div key={size.id} className="grid grid-cols-[5rem_1fr_1fr_1fr] gap-2 px-3 py-2 items-center border-b last:border-b-0 border-slate-100">
            <span className="text-xs font-semibold text-slate-700">{sizeLabel(size)}</span>
            {keys.map((k) => {
              const value = measures[size.id]?.[k] ?? '';
              return (
                <input
                  key={k}
                  type="number" min={0.1} max={300} step={0.1} inputMode="decimal" placeholder="—"
                  aria-label={`${labelOf(k)} for size ${sizeLabel(size)}, in cm`}
                  value={value}
                  onChange={(e) => set(size.id, k, e.target.value)}
                  className={`${cell} ${valid(value) ? 'border-[#E5E9EA]' : 'border-rose-500'}`}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
