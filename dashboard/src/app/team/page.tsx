'use client';

import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '@/components/providers/auth-provider';
import { Badge } from '@/components/ui/badge';
import { errorMessage } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import type { Admin } from '@/lib/types';
import { AdminModal } from '@/features/team/admin-modal';
import { useAdmins, useDeleteAdmin } from '@/features/team/use-team';

export default function TeamPage() {
  const { admin: me } = useAuth();
  const { data: admins = [], isLoading } = useAdmins();
  const remove = useDeleteAdmin();
  const [modal, setModal] = useState<{ admin?: Admin } | null>(null);

  const onDelete = async (a: Admin) => {
    if (!confirm(`Remove ${a.name}? They can no longer sign in.`)) return;
    try {
      await remove.mutateAsync(a.id);
    } catch (err) {
      alert(errorMessage(err));
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Team</h1>
          <p className="text-xs text-slate-500 mt-1">The people who manage the store. All admins have the same full access.</p>
        </div>
        <button onClick={() => setModal({})} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1757DD] hover:bg-[#1348BE] text-white text-xs font-bold shadow-sm self-start cursor-pointer">
          <Plus className="w-4 h-4" /> New admin
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-[#E5E9EA] shadow-sm divide-y divide-slate-100">
        {isLoading && <p className="py-12 text-center text-xs text-slate-400">Loading…</p>}
        {admins.map((a) => (
          <div key={a.id} className="flex items-center justify-between gap-3 px-5 py-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-blue-50 text-[#1757DD] border border-blue-100 font-bold text-sm flex items-center justify-center shrink-0">
                {a.name.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 truncate">
                  {a.name} {a.id === me?.id && <Badge className="ml-1.5">You</Badge>}
                </p>
                <p className="text-xs text-slate-400 truncate">{a.email}{a.createdAt && ` · since ${formatDate(a.createdAt)}`}</p>
              </div>
            </div>
            <div className="flex gap-1">
              <button onClick={() => setModal({ admin: a })} title="Edit" className="p-2 rounded-lg text-slate-400 hover:text-[#1757DD] hover:bg-blue-50 cursor-pointer"><Pencil className="w-4 h-4" /></button>
              {a.id !== me?.id && (
                <button onClick={() => onDelete(a)} title="Remove" className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
              )}
            </div>
          </div>
        ))}
      </div>

      {modal && <AdminModal key={modal.admin?.id ?? 'new'} admin={modal.admin} onClose={() => setModal(null)} />}
    </div>
  );
}
