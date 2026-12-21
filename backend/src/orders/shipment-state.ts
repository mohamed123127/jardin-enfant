import type { Prisma, ShipmentStatus } from '../generated/prisma/client.js';

/**
 * The parcel of an order:
 *
 *   none -> creating -> created
 *           creating -> failed -> creating
 *
 * A `creating` claim older than two minutes is stale: the worker that took it
 * crashed or hung, so another one may take it over.
 *
 * A `failed` parcel carries `shipmentRetryAt` when the cause is temporary (the
 * carrier is busy or unreachable): the sweep claims it again once that time has
 * passed. Without it the cause is permanent and the owner must fix the order.
 */
export const STALE_CLAIM_MS = 2 * 60 * 1000;
export const MIN_RETRY_DELAY_MS = 60 * 1000;
export const SWEEP_BATCH_SIZE = 5;

const CLAIMABLE_FROM: readonly ShipmentStatus[] = ['none', 'failed'];

const staleBefore = (now: Date) => new Date(now.getTime() - STALE_CLAIM_MS);

export const canClaim = (
  status: ShipmentStatus,
  claimedAt: Date | null,
  now: Date,
) =>
  CLAIMABLE_FROM.includes(status) ||
  (status === 'creating' &&
    claimedAt !== null &&
    claimedAt < staleBefore(now));

/** The same rule as `canClaim`, as the filter of the conditional update that takes the claim. */
export const claimableWhere = (now: Date): Prisma.OrderWhereInput => ({
  OR: [
    { shipmentStatus: { in: [...CLAIMABLE_FROM] } },
    { shipmentStatus: 'creating', shipmentClaimedAt: { lt: staleBefore(now) } },
  ],
});

/**
 * A parcel may already exist when the claim comes after an earlier attempt:
 * the carrier may have created it just before we crashed or failed to save it.
 */
export const mustReconcile = (claimedFrom: ShipmentStatus) =>
  claimedFrom !== 'none';

/** When to try again after a failure: never within a minute, and never for a permanent cause (null). */
export const retryAtAfterFailure = (temporaryRetryAt: Date | null, now: Date) =>
  temporaryRetryAt
    ? new Date(
        Math.max(
          temporaryRetryAt.getTime(),
          now.getTime() + MIN_RETRY_DELAY_MS,
        ),
      )
    : null;

/** The orders the sweep claims: failed ones whose retry time came, and stale `creating` claims. */
export const sweepableWhere = (now: Date): Prisma.OrderWhereInput => ({
  status: { notIn: ['cancelled', 'returned'] },
  OR: [
    { shipmentStatus: 'failed', shipmentRetryAt: { lte: now } },
    { shipmentStatus: 'creating', shipmentClaimedAt: { lt: staleBefore(now) } },
  ],
});
