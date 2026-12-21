import {
  canClaim,
  claimableWhere,
  MIN_RETRY_DELAY_MS,
  mustReconcile,
  retryAtAfterFailure,
  STALE_CLAIM_MS,
  sweepableWhere,
} from './shipment-state.js';

const now = new Date('2026-12-04T10:00:00Z');
const ago = (ms: number) => new Date(now.getTime() - ms);

describe('shipment state', () => {
  it('claims an order with no parcel and one that failed', () => {
    expect(canClaim('none', null, now)).toBe(true);
    expect(canClaim('failed', ago(10), now)).toBe(true);
  });

  it('never claims a parcel that is created', () => {
    expect(canClaim('created', ago(STALE_CLAIM_MS * 10), now)).toBe(false);
  });

  it('leaves a fresh claim to its owner and takes a stale one', () => {
    expect(canClaim('creating', ago(STALE_CLAIM_MS - 1000), now)).toBe(false);
    expect(canClaim('creating', ago(STALE_CLAIM_MS + 1000), now)).toBe(true);
  });

  it('does not take a claim without a time', () => {
    expect(canClaim('creating', null, now)).toBe(false);
  });

  it('gives the update filter the same rule', () => {
    expect(claimableWhere(now)).toEqual({
      OR: [
        { shipmentStatus: { in: ['none', 'failed'] } },
        {
          shipmentStatus: 'creating',
          shipmentClaimedAt: { lt: ago(STALE_CLAIM_MS) },
        },
      ],
    });
  });

  it('looks for an existing parcel unless it is the first attempt', () => {
    expect(mustReconcile('none')).toBe(false);
    expect(mustReconcile('failed')).toBe(true);
    expect(mustReconcile('creating')).toBe(true);
  });

  it('retries a temporary failure at the carrier time, never within a minute', () => {
    const later = new Date(now.getTime() + 5 * 60_000);
    expect(retryAtAfterFailure(later, now)).toEqual(later);
    const soon = new Date(now.getTime() + 3000);
    expect(retryAtAfterFailure(soon, now)).toEqual(
      new Date(now.getTime() + MIN_RETRY_DELAY_MS),
    );
    expect(retryAtAfterFailure(ago(1000), now)).toEqual(
      new Date(now.getTime() + MIN_RETRY_DELAY_MS),
    );
  });

  it('never retries a permanent failure', () => {
    expect(retryAtAfterFailure(null, now)).toBeNull();
  });

  it('sweeps failed orders that are due and stale claims, not cancelled orders', () => {
    expect(sweepableWhere(now)).toEqual({
      status: { notIn: ['cancelled', 'returned'] },
      OR: [
        { shipmentStatus: 'failed', shipmentRetryAt: { lte: now } },
        {
          shipmentStatus: 'creating',
          shipmentClaimedAt: { lt: ago(STALE_CLAIM_MS) },
        },
      ],
    });
  });
});
