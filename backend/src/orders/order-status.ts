import type { OrderStatus } from '../generated/prisma/client.js';

/**
 * Where an order can go next:
 *
 *   pending -> confirmed -> shipped -> delivered
 *   pending | confirmed -> cancelled      (before it leaves)
 *   shipped | delivered -> returned       (it comes back)
 *
 * Cancelled and returned are final.
 */
export const NEXT_STATUSES: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipped', 'cancelled'],
  shipped: ['delivered', 'returned'],
  delivered: ['returned'],
  cancelled: [],
  returned: [],
};

export const canMoveTo = (from: OrderStatus, to: OrderStatus) =>
  NEXT_STATUSES[from].includes(to);

/** The statuses to go through to get from `from` to `to`. Empty when there is no way. */
export function stepsTo(from: OrderStatus, to: OrderStatus): OrderStatus[] {
  const paths: OrderStatus[][] = NEXT_STATUSES[from].map((status) => [status]);
  // Breadth first, and the table has no cycle: the first hit is the shortest way.
  for (const path of paths) {
    const last = path[path.length - 1]!;
    if (last === to) return path;
    paths.push(...NEXT_STATUSES[last].map((status) => [...path, status]));
  }
  return [];
}

/** An order that ends here gives its units back to the stock. */
export const releasesStock = (to: OrderStatus) =>
  to === 'cancelled' || to === 'returned';
