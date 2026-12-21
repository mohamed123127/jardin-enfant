'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { errorMessage } from '@/lib/api-client';
import { formatDate, formatPrice, isoDay } from '@/lib/format';
import { useCreateCoupon } from './use-coupons';

/** Creates a coupon by hand, then shows its code so the admin can copy it. */
export function CouponModal({ onClose }: { onClose: () => void }) {
  const create = useCreateCoupon();
  const [value, setValue] = useState('');
  const [expiresOn, setExpiresOn] = useState(() => isoDay(365));
  const [error, setError] = useState<string | null>(null);
  const created = create.data;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await create.mutateAsync({ value: Number(value), expiresOn });
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <Modal title={created ? 'Coupon created' : 'New coupon'} onClose={onClose} maxWidth="max-w-md">
      {created ? (
        <div className="space-y-4 text-center">
          <p className="font-mono text-3xl font-bold tracking-[0.2em] text-slate-900 select-all">{created.code}</p>
          <p className="text-xs text-slate-500">
            {formatPrice(created.value)}, usable now{created.expiresAt && ` until ${formatDate(created.expiresAt)}`}.
          </p>
          <Button onClick={onClose}>Done</Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input label="Value (DA)" type="number" min={1} max={150000} step={1} required value={value} onChange={(e) => setValue(e.target.value)} />
            <Input label="Last day it works" type="date" min={isoDay()} required value={expiresOn} onChange={(e) => setExpiresOn(e.target.value)} />
          </div>
          <p className="text-xs text-slate-500">It can be used right away, once, by anyone who has the code.</p>
          {error && <p className="text-xs font-medium text-rose-500">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" isLoading={create.isPending}>Create</Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
