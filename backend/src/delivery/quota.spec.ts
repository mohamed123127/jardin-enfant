import { CarrierQuota, type QuotaPriority } from './quota.js';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe('CarrierQuota', () => {
  let time: number;
  let quota: CarrierQuota;

  beforeEach(() => {
    time = Date.parse('2026-12-04T10:00:00Z');
    quota = new CarrierQuota(() => time);
  });

  const takeMany = (count: number, priority: QuotaPriority = 'order') =>
    Array.from({ length: count }, () => quota.take(priority));

  it('lets 45 order calls through in a minute and refuses the 46th', () => {
    expect(takeMany(45).every((d) => d.ok)).toBe(true);
    expect(quota.take('order')).toEqual({ ok: false, retryAt: time + MINUTE });
  });

  it('frees a slot when the oldest call leaves the minute', () => {
    quota.take('order');
    time += 10 * SECOND;
    takeMany(44);
    const refused = quota.take('order');
    expect(refused).toEqual({ ok: false, retryAt: time - 10 * SECOND + MINUTE });
    time = (refused as { retryAt: number }).retryAt;
    expect(quota.take('order').ok).toBe(true);
    expect(quota.take('order').ok).toBe(false);
  });

  it('holds 1 800 calls an hour, spread so the minute window never trips', () => {
    for (let i = 0; i < 1_800; i += 1) {
      expect(quota.take('order').ok).toBe(true);
      time += 1.9 * SECOND;
    }
    const refused = quota.take('order');
    expect(refused.ok).toBe(false);
    expect(refused).toEqual({ ok: false, retryAt: Date.parse('2026-12-04T10:00:00Z') + HOUR });
  });

  it('holds 18 000 calls a day and prunes the ones older than a day', () => {
    const start = time;
    for (let i = 0; i < 18_000; i += 1) {
      expect(quota.take('order').ok).toBe(true);
      time += 2.1 * SECOND;
    }
    expect(time - start).toBeLessThan(DAY);
    expect(quota.take('order')).toEqual({ ok: false, retryAt: start + DAY });

    time = start + DAY;
    expect(quota.take('order').ok).toBe(true);
    expect(quota.take('order').ok).toBe(false);
  });

  it('gives checkout 85% and tracking 60% of the minute', () => {
    expect(takeMany(27, 'tracking').every((d) => d.ok)).toBe(true);
    expect(quota.take('tracking').ok).toBe(false);
    expect(takeMany(38 - 27, 'checkout').every((d) => d.ok)).toBe(true);
    expect(quota.take('checkout').ok).toBe(false);
    expect(takeMany(45 - 38).every((d) => d.ok)).toBe(true);
    expect(quota.take('order').ok).toBe(false);
  });

  it('counts the calls of every priority against a share', () => {
    takeMany(30);
    expect(quota.take('tracking').ok).toBe(false);
    expect(quota.take('checkout').ok).toBe(true);
  });

  it('applies the shares to the hour window too', () => {
    for (let i = 0; i < 1_080; i += 1) {
      expect(quota.take('tracking').ok).toBe(true);
      time += 3 * SECOND;
    }
    const refused = quota.take('tracking');
    expect(refused.ok).toBe(false);
    expect(quota.take('order').ok).toBe(true);
  });

  it('refuses every priority until a blocked time, then lets calls through', () => {
    quota.block(time + 90 * SECOND);
    for (const priority of ['order', 'checkout', 'tracking'] as const) {
      expect(quota.take(priority)).toEqual({ ok: false, retryAt: time + 90 * SECOND });
    }
    time += 90 * SECOND;
    expect(quota.take('order').ok).toBe(true);
  });

  it('never shortens a block', () => {
    quota.block(time + 90 * SECOND);
    quota.block(time + 10 * SECOND);
    expect(quota.take('order')).toEqual({ ok: false, retryAt: time + 90 * SECOND });
  });

  it('does not record a refused call', () => {
    takeMany(45);
    quota.take('order');
    quota.take('order');
    time += MINUTE;
    expect(takeMany(45).every((d) => d.ok)).toBe(true);
  });
});
