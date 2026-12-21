import { Badge, type BadgeProps } from '@/components/ui/badge';
import type { CouponStatus } from '@/lib/types';

const STATUS: Record<CouponStatus, { label: string; variant: BadgeProps['variant'] }> = {
  active: { label: 'Active', variant: 'success' },
  waiting: { label: 'Waiting for delivery', variant: 'warning' },
  used: { label: 'Used', variant: 'secondary' },
  expired: { label: 'Expired', variant: 'outline' },
  disabled: { label: 'Disabled', variant: 'destructive' },
};

export function CouponStatusBadge({ status }: { status: CouponStatus }) {
  return <Badge variant={STATUS[status].variant}>{STATUS[status].label}</Badge>;
}
