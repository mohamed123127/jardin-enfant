'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { errorMessage } from '@/lib/api-client';
import type { NotifyEvent, NotifyEventType } from '@/lib/types';
import { useCreateEvent, useUpdateEvent } from './use-notifications';

export const TYPE_LABELS: Record<NotifyEventType, string> = {
  store_opening: 'Store opening',
  promotion: 'Promotion',
  new_collection: 'New collection',
  other: 'Other',
};

/** The date and time as written in Algeria (UTC+1, no daylight saving), for a datetime-local input. */
const toLocalInput = (iso: string) =>
  new Date(new Date(iso).getTime() + 3_600_000).toISOString().slice(0, 16);
const fromLocalInput = (value: string) => `${value}:00+01:00`;

const field =
  'w-full px-3 py-2.5 rounded-xl bg-white border border-[#E5E9EA] text-slate-800 text-sm focus:outline-none focus:border-[#1757DD] focus:ring-1 focus:ring-[#1757DD]/20';

export function EventModal({ event, onClose }: { event?: NotifyEvent; onClose: () => void }) {
  const create = useCreateEvent();
  const update = useUpdateEvent();
  const [form, setForm] = useState({
    type: event?.type ?? ('store_opening' as NotifyEventType),
    title: event?.title ?? '',
    subject: event?.subject ?? '',
    message: event?.message ?? '',
    sendAt: event ? toLocalInput(event.sendAt) : '',
    active: event?.active ?? true,
  });
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const data = { ...form, sendAt: fromLocalInput(form.sendAt) };
    try {
      if (event) await update.mutateAsync({ id: event.id, data });
      else await create.mutateAsync(data);
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <Modal title={event ? 'Edit event' : 'New event'} onClose={onClose} maxWidth="max-w-xl">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">Type</label>
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as NotifyEventType })} className={field}>
              {Object.entries(TYPE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          <Input label="Send date and time (Algeria)" type="datetime-local" required value={form.sendAt} onChange={(e) => setForm({ ...form, sendAt: e.target.value })} />
        </div>
        <Input label="Title (shown in the email)" required maxLength={100} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <Input label="Email subject" required maxLength={150} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-700">Message</label>
          <textarea required rows={5} maxLength={2000} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className={field} />
        </div>
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
          <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} />
          Take signups from the coming-soon page (only one event at a time)
        </label>
        {event?.sentAt && <p className="text-xs text-amber-600">This event was already sent. A new send date will send it again to people who signed up since.</p>}
        {error && <p className="text-xs font-medium text-rose-500">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" isLoading={create.isPending || update.isPending}>{event ? 'Save' : 'Create'}</Button>
        </div>
      </form>
    </Modal>
  );
}
