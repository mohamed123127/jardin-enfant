export type QuotaPriority = 'order' | 'checkout' | 'tracking';

/** The E-com limits are 50 per minute, 2 000 per hour and 20 000 per day, shared with other tools using the same key. */
const WINDOWS = [
  { ms: 60_000, limit: 45 },
  { ms: 60 * 60_000, limit: 1_800 },
  { ms: 24 * 60 * 60_000, limit: 18_000 },
] as const;

/** The share of each window a caller may use, so tracking views never starve the parcels of orders. */
const SHARE: Record<QuotaPriority, number> = {
  order: 1,
  checkout: 0.85,
  tracking: 0.6,
};

export type QuotaDecision = { ok: true } | { ok: false; retryAt: number };

/**
 * Sliding windows, stricter than E-com's fixed ones: any fixed window then
 * holds at most as many calls as the sliding window allows.
 */
export class CarrierQuota {
  private calls: number[] = [];
  private blockedUntil = 0;

  constructor(private readonly now: () => number) {}

  /** Records the call and returns ok, or refuses with the earliest instant a slot of this priority frees up. */
  take(priority: QuotaPriority): QuotaDecision {
    const now = this.now();
    const oldest = now - WINDOWS[WINDOWS.length - 1]!.ms;
    const expired = this.calls.findIndex((at) => at > oldest);
    this.calls.splice(0, expired === -1 ? this.calls.length : expired);

    let retryAt = this.blockedUntil > now ? this.blockedUntil : 0;
    for (const { ms, limit } of WINDOWS) {
      const allowed = Math.floor(limit * SHARE[priority]);
      const start = this.calls.findIndex((at) => at > now - ms);
      const count = start === -1 ? 0 : this.calls.length - start;
      if (count >= allowed) {
        retryAt = Math.max(retryAt, this.calls[this.calls.length - allowed]! + ms);
      }
    }
    if (retryAt > 0) return { ok: false, retryAt };
    this.calls.push(now);
    return { ok: true };
  }

  /** Refuses every call until this instant: E-com itself answered 429. */
  block(untilMs: number) {
    this.blockedUntil = Math.max(this.blockedUntil, untilMs);
  }
}
