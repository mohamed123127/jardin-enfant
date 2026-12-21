export interface HitResult {
  allowed: boolean;
  /** Seconds until the window resets, for the Retry-After header. */
  retryAfter: number;
}

interface Window {
  count: number;
  resetAt: number;
}

/**
 * Fixed-window counters kept in memory. Good for one instance; with several
 * replicas each one counts on its own, so the real limit is multiplied.
 * The map is capped so a flood of new IPs cannot grow it without end.
 */
export class RateLimiter {
  private readonly windows = new Map<string, Window>();

  constructor(private readonly maxKeys = 50_000) {}

  hit(key: string, limit: number, windowMs: number, now = Date.now()): HitResult {
    let window = this.windows.get(key);
    if (!window || window.resetAt <= now) {
      if (!window && this.windows.size >= this.maxKeys) this.sweep(now);
      if (!window && this.windows.size >= this.maxKeys) {
        // Still full of live windows: drop the oldest key (Map keeps insertion order).
        const oldest = this.windows.keys().next().value;
        if (oldest !== undefined) this.windows.delete(oldest);
      }
      window = { count: 0, resetAt: now + windowMs };
      this.windows.set(key, window);
    }
    window.count += 1;
    return {
      allowed: window.count <= limit,
      retryAfter: Math.max(1, Math.ceil((window.resetAt - now) / 1000)),
    };
  }

  /** Whether the key is over the limit right now, without counting a hit. */
  isOver(key: string, limit: number, now = Date.now()): HitResult {
    const window = this.windows.get(key);
    if (!window || window.resetAt <= now) return { allowed: true, retryAfter: 0 };
    return {
      allowed: window.count < limit,
      retryAfter: Math.max(1, Math.ceil((window.resetAt - now) / 1000)),
    };
  }

  sweep(now = Date.now()) {
    for (const [key, window] of this.windows) {
      if (window.resetAt <= now) this.windows.delete(key);
    }
  }

  get size() {
    return this.windows.size;
  }
}
