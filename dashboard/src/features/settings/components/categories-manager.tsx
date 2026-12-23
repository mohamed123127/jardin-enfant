'use client';

import { useState } from 'react';
import { Pencil, Trash2, Plus, Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { errorMessage } from '@/lib/api-client';
import {
  useCategories,
  useCreateCategory,
  useDeleteCategory,
  useUpdateCategory,
} from '../hooks/use-settings';

const EMPTY = { nameAr: '', nameFr: '' };

/** The categories a product can join. The store uses them as a filter. */
export function CategoriesManager() {
  const { data: categories = [], isLoading } = useCategories();
  const create = useCreateCategory();
  const update = useUpdateCategory();
  const remove = useDeleteCategory();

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
    try {
      if (editingId) await update.mutateAsync({ id: editingId, data: form });
      else await create.mutateAsync(form);
      reset();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const onDelete = async (id: number) => {
    if (!confirm('Delete this category? Its products stay, they just leave it.')) return;
    setError(null);
    try {
      await remove.mutateAsync(id);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      <form onSubmit={submit} className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-3 items-end">
        <Input label="Name (French)" value={form.nameFr} required onChange={(e) => setForm({ ...form, nameFr: e.target.value })} />
        <Input label="Name (Arabic)" dir="rtl" value={form.nameAr} required onChange={(e) => setForm({ ...form, nameAr: e.target.value })} />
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
        <p className="text-xs text-slate-400">Loading categories…</p>
      ) : categories.length === 0 ? (
        <p className="text-xs text-slate-400 py-6 text-center">No categories yet. Add one, then pick it on your products.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {categories.map((c) => (
            <li key={c.id} className="py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">{c.nameFr}</p>
                <p className="text-xs text-slate-400 truncate" dir="rtl">{c.nameAr}</p>
              </div>
              <div className="flex gap-1">
                <Button variant="ghost" size="icon" title="Edit" onClick={() => { setEditingId(c.id); setForm({ nameAr: c.nameAr, nameFr: c.nameFr }); }}>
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
