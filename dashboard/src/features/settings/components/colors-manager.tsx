'use client';

import { useState } from 'react';
import { Pencil, Trash2, Plus, Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { errorMessage } from '@/lib/api-client';
import { COLOR_FAMILIES, type ColorFamily } from '@/lib/types';
import {
  useColors,
  useCreateColor,
  useDeleteColor,
  useUpdateColor,
} from '../hooks/use-settings';

const EMPTY: { nameAr: string; nameFr: string; hex: string; family: ColorFamily | '' } = {
  nameAr: '',
  nameFr: '',
  hex: '#1757DD',
  family: '',
};

export function ColorsManager() {
  const { data: colors = [], isLoading } = useColors();
  const create = useCreateColor();
  const update = useUpdateColor();
  const remove = useDeleteColor();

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
    if (!form.family) {
      setError('Choose the basic color of this color.');
      return;
    }
    const data = { ...form, family: form.family };
    try {
      if (editingId) await update.mutateAsync({ id: editingId, data });
      else await create.mutateAsync(data);
      reset();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const onDelete = async (id: number) => {
    if (!confirm('Delete this color?')) return;
    setError(null);
    try {
      await remove.mutateAsync(id);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      <form onSubmit={submit} className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto_auto_auto] gap-3 items-end">
        <Input label="Name (French)" value={form.nameFr} required onChange={(e) => setForm({ ...form, nameFr: e.target.value })} />
        <Input label="Name (Arabic)" dir="rtl" value={form.nameAr} required onChange={(e) => setForm({ ...form, nameAr: e.target.value })} />
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-700">Color</label>
          <input
            type="color"
            value={form.hex}
            onChange={(e) => setForm({ ...form, hex: e.target.value.toUpperCase() })}
            className="h-10 w-14 rounded-xl border border-[#E5E9EA] bg-white p-1 cursor-pointer"
          />
        </div>
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-700">Basic color</label>
          <select
            value={form.family}
            required
            onChange={(e) => setForm({ ...form, family: e.target.value as ColorFamily })}
            className="h-10 rounded-xl border border-[#E5E9EA] bg-white px-3 text-sm capitalize cursor-pointer"
          >
            <option value="">Choose…</option>
            {COLOR_FAMILIES.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
        </div>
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
        <p className="text-xs text-slate-400">Loading colors…</p>
      ) : colors.length === 0 ? (
        <p className="text-xs text-slate-400 py-6 text-center">No colors yet.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {colors.map((c) => (
            <li key={c.id} className="py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-7 h-7 rounded-lg border border-black/10 shrink-0" style={{ background: c.hex }} />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">{c.nameFr}</p>
                  <p className="text-xs text-slate-400 truncate" dir="rtl">{c.nameAr}</p>
                </div>
                <span className="text-[11px] font-mono text-slate-400">{c.hex}</span>
                <span className="text-[11px] font-semibold text-slate-500 capitalize">{c.family}</span>
              </div>
              <div className="flex gap-1">
                <Button variant="ghost" size="icon" title="Edit" onClick={() => { setEditingId(c.id); setForm({ nameAr: c.nameAr, nameFr: c.nameFr, hex: c.hex, family: c.family }); }}>
                  <Pencil className="w-4 h-4" />
                </Button>
                <Button variant="ghost" size="icon" title="Delete" className="hover:text-rose-600 hover:bg-rose-50" onClick={() => onDelete(c.id)}>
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
