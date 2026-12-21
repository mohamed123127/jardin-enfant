'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { errorMessage } from '@/lib/api-client';
import type { Admin } from '@/lib/types';
import { useCreateAdmin, useUpdateAdmin } from './use-team';

export function AdminModal({ admin, onClose }: { admin?: Admin; onClose: () => void }) {
  const create = useCreateAdmin();
  const update = useUpdateAdmin();
  const [name, setName] = useState(admin?.name ?? '');
  const [email, setEmail] = useState(admin?.email ?? '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      if (admin) await update.mutateAsync({ id: admin.id, data: { name, email, ...(password ? { password } : {}) } });
      else await create.mutateAsync({ name, email, password });
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <Modal title={admin ? 'Edit admin' : 'New admin'} subtitle="Every admin has full access." onClose={onClose} maxWidth="max-w-md">
      <form onSubmit={submit} className="space-y-4" autoComplete="off">
        <Input label="Name" required value={name} onChange={(e) => setName(e.target.value)} />
        <Input label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Input label={admin ? 'New password (leave empty to keep it)' : 'Password (8 characters or more)'} type="password" autoComplete="new-password"
          required={!admin} minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="text-xs font-medium text-rose-500">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" isLoading={create.isPending || update.isPending}>{admin ? 'Save' : 'Create'}</Button>
        </div>
      </form>
    </Modal>
  );
}
