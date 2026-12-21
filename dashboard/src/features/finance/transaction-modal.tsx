'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { errorMessage } from '@/lib/api-client';
import { isoDay } from '@/lib/format';
import type { Transaction } from '@/lib/types';
import { useCreateTransaction, useUpdateTransaction } from './use-finance';

const SUGGESTIONS = ['Advertising', 'Packaging', 'Rent', 'Salaries', 'Supplier payment', 'Photography', 'Other'];

export function TransactionModal({ transaction, onClose }: { transaction?: Transaction; onClose: () => void }) {
  const create = useCreateTransaction();
  const update = useUpdateTransaction();
  const [type, setType] = useState<'income' | 'expense'>(transaction?.type ?? 'expense');
  const [category, setCategory] = useState(transaction?.category ?? '');
  const [amount, setAmount] = useState(transaction ? String(transaction.amount) : '');
  const [date, setDate] = useState(transaction?.date ?? isoDay());
  const [note, setNote] = useState(transaction?.note ?? '');
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const data = { type, category, amount: Math.round(Number(amount)), date, note: note.trim() || null };
    try {
      if (transaction) await update.mutateAsync({ id: transaction.id, data });
      else await create.mutateAsync(data);
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <Modal title={transaction ? 'Edit transaction' : 'New transaction'} onClose={onClose} maxWidth="max-w-md">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
          {(['expense', 'income'] as const).map((t) => (
            <button key={t} type="button" onClick={() => setType(t)}
              className={`py-2 rounded-lg text-xs font-bold capitalize cursor-pointer transition-all ${type === t ? 'bg-white shadow-sm ' + (t === 'expense' ? 'text-rose-600' : 'text-[#1757DD]') : 'text-slate-500'}`}>
              {t}
            </button>
          ))}
        </div>
        <div>
          <Input label="Category" list="categories" required maxLength={60} value={category} onChange={(e) => setCategory(e.target.value)} />
          <datalist id="categories">{SUGGESTIONS.map((s) => <option key={s} value={s} />)}</datalist>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Input label="Amount (DA)" type="number" min={1} step={1} required value={amount} onChange={(e) => setAmount(e.target.value)} />
          <Input label="Date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <Input label="Note (optional)" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
        {error && <p className="text-xs font-medium text-rose-500">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" isLoading={create.isPending || update.isPending}>{transaction ? 'Save' : 'Add'}</Button>
        </div>
      </form>
    </Modal>
  );
}
