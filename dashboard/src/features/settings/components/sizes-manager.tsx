'use client';

import { useState } from 'react';
import { Pencil, Trash2, Plus, Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { errorMessage } from '@/lib/api-client';
import { parseAgeInput, sizeLabel } from '@/lib/format';
import {
  useCreateSize,
  useDeleteSize,
  useSizes,
  useUpdateSize,
} from '../hooks/use-settings';

type Unit = 'months' | 'years';
const EMPTY = { name: '', unitName: 'years' as Unit, order: '' };

export function SizesManager() {
  const { data: sizes = [], isLoading } = useSizes();
  const create = useCreateSize();
  const update = useUpdateSize();
  const remove = useDeleteSize();

  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setForm(EMPTY);
    setEditingId(null);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const age = parseAgeInput(form.name);
    if ('error' in age) {
      setError(age.error);
      return;
    }
    // A size sorts after the existing ones unless an order is given.
    const order = form.order === '' ? Math.max(0, ...sizes.map((s) => s.order)) + 1 : Number(form.order);
    const data = { name: age.name, maxName: age.maxName, unitName: form.unitName, order };
    try {
      if (editingId) await update.mutateAsync({ id: editingId, data });
      else await create.mutateAsync(data);
      reset();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const onDelete = async (id: number) => {
    if (!confirm('Delete this size?')) return;
    setError(null);
    try {
      await remove.mutateAsync(id);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const parsedAge = form.name.trim() === '' ? null : parseAgeInput(form.name);
  const preview =
    parsedAge && !('error' in parsedAge) ? sizeLabel({ ...parsedAge, unitName: form.unitName }) : null;

  const sorted = [...sizes].sort((a, b) => a.order - b.order);

  return (
    <div className="space-y-5">
      <form onSubmit={submit} className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_1fr_auto] gap-3 items-end">
        <div className="space-y-1.5">
          <Input label="Age (3 or 1-2)" type="text" inputMode="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          {parsedAge && (
            <p className={`text-[11px] ${'error' in parsedAge ? 'text-rose-500' : 'text-slate-500'}`}>
              {'error' in parsedAge ? parsedAge.error : `Saved as ${preview}`}
            </p>
          )}
        </div>
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-700">Unit</label>
          <select
            value={form.unitName}
            onChange={(e) => setForm({ ...form, unitName: e.target.value as Unit })}
            className="h-10 w-full rounded-xl border border-[#E5E9EA] bg-white px-3 text-sm focus:outline-none focus:border-[#1757DD]"
          >
            <option value="months">Months</option>
            <option value="years">Years</option>
          </select>
        </div>
        <Input label="Order (optional)" type="number" value={form.order} onChange={(e) => setForm({ ...form, order: e.target.value })} />
        <div className="flex gap-2">
          <Button type="submit" isLoading={create.isPending || update.isPending}>
            {editingId ? <Check className="w-4 h-4 mr-1" /> : <Plus className="w-4 h-4 mr-1" />}
            {editingId ? 'Save' : 'Add'}
          </Button>
          {editingId && (
            <Button type="button" variant="outline" onClick={reset}>
              <X className="w-4 h-4" />
            </Button>
          )}
        </div>
      </form>

      {error && <p className="text-xs font-medium text-rose-500">{error}</p>}

      {isLoading ? (
        <p className="text-xs text-slate-400">Loading sizes…</p>
      ) : sorted.length === 0 ? (
        <p className="text-xs text-slate-400 py-6 text-center">No sizes yet.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {sorted.map((s) => (
            <li key={s.id} className="py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="text-sm font-semibold text-slate-900">{sizeLabel(s)}</span>
                <span className="text-[11px] text-slate-400">order {s.order}</span>
              </div>
              <div className="flex gap-1">
                <Button variant="ghost" size="icon" title="Edit" onClick={() => { setEditingId(s.id); setForm({ name: s.name === s.maxName ? String(s.name) : `${s.name}-${s.maxName}`, unitName: s.unitName, order: String(s.order) }); }}>
                  <Pencil className="w-4 h-4" />
                </Button>
                <Button variant="ghost" size="icon" title="Delete" className="hover:text-rose-600 hover:bg-rose-50" onClick={() => onDelete(s.id)}>
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
