import { RateLimiter } from './rate-limiter.js';

describe('RateLimiter', () => {
  it('allows up to the limit in a window, then refuses until it resets', () => {
    const limiter = new RateLimiter();
    const t = 1_000_000;
    expect(limiter.hit('ip', 2, 1000, t).allowed).toBe(true);
    expect(limiter.hit('ip', 2, 1000, t).allowed).toBe(true);
    const third = limiter.hit('ip', 2, 1000, t + 400);
    expect(third).toEqual({ allowed: false, retryAfter: 1 });
    expect(limiter.hit('ip', 2, 1000, t + 1000).allowed).toBe(true);
  });

  it('keeps keys apart', () => {
    const limiter = new RateLimiter();
    expect(limiter.hit('a', 1, 1000, 0).allowed).toBe(true);
    expect(limiter.hit('b', 1, 1000, 0).allowed).toBe(true);
    expect(limiter.hit('a', 1, 1000, 0).allowed).toBe(false);
  });

  it('never holds more keys than its cap', () => {
    const limiter = new RateLimiter(3);
    for (let i = 0; i < 10; i++) limiter.hit(`ip${i}`, 1, 60_000, 0);
    expect(limiter.size).toBe(3);
  });

  it('reads a key without counting a hit', () => {
    const limiter = new RateLimiter();
    limiter.hit('ip', 1, 1000, 0);
    expect(limiter.isOver('ip', 1, 10).allowed).toBe(false);
    expect(limiter.isOver('ip', 1, 2000).allowed).toBe(true);
    expect(limiter.isOver('other', 1, 10).allowed).toBe(true);
  });
});
