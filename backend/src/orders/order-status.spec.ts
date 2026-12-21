import { canMoveTo, NEXT_STATUSES, stepsTo, releasesStock } from './order-status.js';

describe('order status', () => {
  it('follows the normal path', () => {
    expect(canMoveTo('pending', 'confirmed')).toBe(true);
    expect(canMoveTo('confirmed', 'shipped')).toBe(true);
    expect(canMoveTo('shipped', 'delivered')).toBe(true);
  });

  it('does not skip a step or go back', () => {
    expect(canMoveTo('pending', 'shipped')).toBe(false);
    expect(canMoveTo('confirmed', 'pending')).toBe(false);
    expect(canMoveTo('delivered', 'shipped')).toBe(false);
  });

  it('can cancel only before the order leaves', () => {
    expect(canMoveTo('pending', 'cancelled')).toBe(true);
    expect(canMoveTo('confirmed', 'cancelled')).toBe(true);
    expect(canMoveTo('shipped', 'cancelled')).toBe(false);
  });

  it('can return a shipped or delivered order', () => {
    expect(canMoveTo('shipped', 'returned')).toBe(true);
    expect(canMoveTo('delivered', 'returned')).toBe(true);
  });

  it('has no way out of a final status', () => {
    expect(NEXT_STATUSES.cancelled).toEqual([]);
    expect(NEXT_STATUSES.returned).toEqual([]);
  });

  it('gives stock back only when the order ends without a sale', () => {
    expect(releasesStock('cancelled')).toBe(true);
    expect(releasesStock('returned')).toBe(true);
    expect(releasesStock('delivered')).toBe(false);
  });
});

describe('the way to a status', () => {
  it('goes through every step in between', () => {
    expect(stepsTo('pending', 'shipped')).toEqual(['confirmed', 'shipped']);
    expect(stepsTo('pending', 'delivered')).toEqual(['confirmed', 'shipped', 'delivered']);
    expect(stepsTo('confirmed', 'returned')).toEqual(['shipped', 'returned']);
    expect(stepsTo('delivered', 'returned')).toEqual(['returned']);
  });

  it('is empty when there is nowhere to go', () => {
    expect(stepsTo('shipped', 'shipped')).toEqual([]);
    expect(stepsTo('delivered', 'shipped')).toEqual([]);
    expect(stepsTo('cancelled', 'delivered')).toEqual([]);
  });
});
