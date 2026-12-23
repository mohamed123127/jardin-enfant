'use client';

import { useState } from 'react';
import { Pencil, Plus, RotateCw, Trash2, Users } from 'lucide-react';
import { Pager } from '@/components/ui/pager';
import { errorMessage } from '@/lib/api-client';
import { formatDateTime } from '@/lib/format';
import type { NotifyEvent } from '@/lib/types';
import { EventModal, TYPE_LABELS } from '@/features/notifications/event-modal';
import {
  useDeleteEvent,
  useDeleteSignup,
  useDeleteSubscriber,
  useNotifyEvents,
  useNotifySignups,
  useNotifySubscribers,
  useRetryEvent,
  useUpdateEvent,
} from '@/features/notifications/use-notifications';

const STATUS_STYLE = {
  pending: 'bg-amber-50 text-amber-700',
  sent: 'bg-emerald-50 text-emerald-700',
  failed: 'bg-rose-50 text-rose-700',
} as const;

const Pill = ({ tone, children }: { tone: string; children: React.ReactNode }) => (
  <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${tone}`}>{children}</span>
);

function eventState(e: NotifyEvent) {
  if (e.sentAt) return <Pill tone="bg-emerald-50 text-emerald-700">Sent</Pill>;
  return new Date(e.sendAt) <= new Date()
    ? <Pill tone="bg-amber-50 text-amber-700">Sending…</Pill>
    : <Pill tone="bg-slate-100 text-slate-600">Scheduled</Pill>;
}

export default function NotificationsPage() {
  const events = useNotifyEvents();
  const update = useUpdateEvent();
  const remove = useDeleteEvent();
  const retry = useRetryEvent();
  const removeSignup = useDeleteSignup();
  const removeSubscriber = useDeleteSubscriber();
  const [subPage, setSubPage] = useState(1);
  const subscribers = useNotifySubscribers(subPage);
  const [modal, setModal] = useState<{ event?: NotifyEvent } | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const signups = useNotifySignups(selectedId, page);
  const list = events.data ?? [];
  const selected = list.find((e) => e.id === selectedId) ?? null;

  const run = async (action: () => Promise<unknown>) => {
    try {
      await action();
    } catch (err) {
      alert(errorMessage(err));
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Notifications</h1>
          <p className="text-xs text-slate-500 mt-1">
            Visitors leave their email on the coming-soon page. On the send date each one gets your message. Every email is kept, even when no event is open, and added to each new event. {subscribers.data?.meta.total ?? 0} emails saved.
          </p>
        </div>
        <button onClick={() => setModal({})} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1757DD] hover:bg-[#1348BE] text-white text-xs font-bold shadow-sm self-start cursor-pointer">
          <Plus className="w-4 h-4" /> New event
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-[#E5E9EA] shadow-sm overflow-x-auto">
        {list.length === 0 ? (
          <p className="py-12 text-center text-xs text-slate-400">{events.isLoading ? 'Loading…' : 'No events yet. Create one to start collecting emails.'}</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-400">
              <tr>{['Event', 'Type', 'Send date', 'Emails', 'Status', 'Signups', ''].map((h) => <th key={h} className="px-4 py-3 font-bold">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {list.map((e) => (
                <tr key={e.id} className={`hover:bg-slate-50/60 ${e.id === selectedId ? 'bg-blue-50/40' : ''}`}>
                  <td className="px-4 py-3 font-semibold text-slate-900">{e.title}</td>
                  <td className="px-4 py-3 text-slate-600">{TYPE_LABELS[e.type]}</td>
                  <td className="px-4 py-3 text-slate-500">{formatDateTime(e.sendAt)}</td>
                  <td className="px-4 py-3 text-slate-700">
                    <span className="font-bold">{e.signups}</span>
                    <span className="text-slate-400"> · {e.sent} sent{e.pending > 0 && `, ${e.pending} waiting`}{e.failed > 0 && `, ${e.failed} failed`}</span>
                  </td>
                  <td className="px-4 py-3">{eventState(e)}</td>
                  <td className="px-4 py-3">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-600">
                      <input type="checkbox" checked={e.active} disabled={!!e.sentAt}
                        onChange={(ev) => run(() => update.mutateAsync({ id: e.id, data: { active: ev.target.checked } }))} />
                      Open
                    </label>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      {e.failed > 0 && (
                        <button onClick={() => run(() => retry.mutateAsync(e.id))} title="Retry failed emails" className="p-2 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50 cursor-pointer"><RotateCw className="w-4 h-4" /></button>
                      )}
                      <button onClick={() => { setSelectedId(e.id); setPage(1); }} title="Show emails" className="p-2 rounded-lg text-slate-400 hover:text-[#1757DD] hover:bg-blue-50 cursor-pointer"><Users className="w-4 h-4" /></button>
                      <button onClick={() => setModal({ event: e })} title="Edit" className="p-2 rounded-lg text-slate-400 hover:text-[#1757DD] hover:bg-blue-50 cursor-pointer"><Pencil className="w-4 h-4" /></button>
                      <button
                        onClick={() => {
                          if (!confirm(`Delete "${e.title}" and its ${e.signups} emails?`)) return;
                          if (selectedId === e.id) setSelectedId(null);
                          run(() => remove.mutateAsync(e.id));
                        }}
                        title="Delete" className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {selected && (
        <div className="bg-white rounded-2xl border border-[#E5E9EA] shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#E5E9EA]">
            <h2 className="text-sm font-bold text-slate-900">Emails for “{selected.title}” ({selected.signups})</h2>
            <button onClick={() => setSelectedId(null)} className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer">Close</button>
          </div>
          {!signups.data || signups.data.data.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-400">{signups.isLoading ? 'Loading…' : 'Nobody has signed up yet.'}</p>
          ) : (
            <>
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-400">
                  <tr>{['Email', 'Event type', 'Signed up', 'Status', ''].map((h) => <th key={h} className="px-4 py-3 font-bold">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {signups.data.data.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3 font-semibold text-slate-900">{s.email}</td>
                      <td className="px-4 py-3 text-slate-600">{TYPE_LABELS[selected.type]}</td>
                      <td className="px-4 py-3 text-slate-500">{formatDateTime(s.createdAt)}</td>
                      <td className="px-4 py-3">
                        <Pill tone={STATUS_STYLE[s.status]}>{s.status}</Pill>
                        {s.error && <span className="ml-2 text-[10px] text-rose-500" title={s.error}>error</span>}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end">
                          <button
                            onClick={() => confirm(`Remove ${s.email}?`) && run(() => removeSignup.mutateAsync(s.id))}
                            title="Remove" className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Pager meta={signups.data.meta} noun="emails" onPageChange={setPage} />
            </>
          )}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-[#E5E9EA] shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E5E9EA]">
          <h2 className="text-sm font-bold text-slate-900">All saved emails ({subscribers.data?.meta.total ?? 0})</h2>
        </div>
        {!subscribers.data || subscribers.data.data.length === 0 ? (
          <p className="py-10 text-center text-xs text-slate-400">{subscribers.isLoading ? 'Loading…' : 'No email saved yet.'}</p>
        ) : (
          <>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-400">
                <tr>{['Email', 'Saved on', 'Emails', ''].map((h) => <th key={h} className="px-4 py-3 font-bold">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {subscribers.data.data.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 font-semibold text-slate-900">{s.email}</td>
                    <td className="px-4 py-3 text-slate-500">{formatDateTime(s.createdAt)}</td>
                    <td className="px-4 py-3">
                      {s.isSubscribed
                        ? <Pill tone="bg-emerald-50 text-emerald-700">Subscribed</Pill>
                        : <Pill tone="bg-slate-100 text-slate-600">Unsubscribed{s.unsubscribedAt ? ` · ${formatDateTime(s.unsubscribedAt)}` : ''}</Pill>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end">
                        <button
                          onClick={() => confirm(`Remove ${s.email}? Its waiting emails are cancelled.`) && run(() => removeSubscriber.mutateAsync(s.id))}
                          title="Remove" className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pager meta={subscribers.data.meta} noun="emails" onPageChange={setSubPage} />
          </>
        )}
      </div>

      {modal && <EventModal key={modal.event?.id ?? 'new'} event={modal.event} onClose={() => setModal(null)} />}
    </div>
  );
}
