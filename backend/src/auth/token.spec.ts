import { createToken, readToken, SESSION_DAYS } from './token.js';

const secret = 'a'.repeat(32);
const now = Date.UTC(2026, 0, 1);

describe('session token', () => {
  it('gives back the admin id', () => {
    expect(readToken(createToken(7, secret, now), secret, now)).toBe(7);
  });

  it('expires after the session length', () => {
    const token = createToken(7, secret, now);
    const day = 24 * 3600 * 1000;
    expect(readToken(token, secret, now + (SESSION_DAYS - 1) * day)).toBe(7);
    expect(readToken(token, secret, now + SESSION_DAYS * day)).toBeNull();
  });

  it('refuses another secret, an edited payload and junk', () => {
    const token = createToken(7, secret, now);
    expect(readToken(token, 'b'.repeat(32), now)).toBeNull();
    const [, signature] = token.split('.');
    const forged = Buffer.from(
      JSON.stringify({ sub: 1, exp: 9_999_999_999 }),
    ).toString('base64url');
    expect(readToken(`${forged}.${signature}`, secret, now)).toBeNull();
    expect(readToken('junk', secret, now)).toBeNull();
    expect(readToken('a.b.c', secret, now)).toBeNull();
  });
});
