import { Badge } from '@/components/ui/badge';
import type { OrderStatus } from '@/lib/types';

const VARIANT: Record<OrderStatus, 'warning' | 'default' | 'secondary' | 'success' | 'destructive' | 'outline'> = {
  pending: 'warning',
  confirmed: 'default',
  shipped: 'secondary',
  delivered: 'success',
  cancelled: 'destructive',
  returned: 'outline',
};

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  returned: 'Returned',
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  return <Badge variant={VARIANT[status]}>{STATUS_LABEL[status]}</Badge>;
}
