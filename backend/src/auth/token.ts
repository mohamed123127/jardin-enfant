import { createHmac, timingSafeEqual } from 'node:crypto';

export const SESSION_DAYS = 7;

interface Payload {
  /** Admin id. */
  sub: number;
  /** Expiry, in seconds since 1970. */
  exp: number;
}

const sign = (body: string, secret: string) =>
  createHmac('sha256', secret).update(body).digest('base64url');

/** A signed session token: "<payload>.<signature>". Nothing secret is inside it. */
export function createToken(
  adminId: number,
  secret: string,
  now = Date.now(),
): string {
  const payload: Payload = {
    sub: adminId,
    exp: Math.floor(now / 1000) + SESSION_DAYS * 24 * 3600,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${body}.${sign(body, secret)}`;
}

/** The admin id, or null when the token is forged, damaged or expired. */
export function readToken(
  token: string,
  secret: string,
  now = Date.now(),
): number | null {
  const [body, signature, extra] = token.split('.');
  if (!body || !signature || extra !== undefined) return null;
  const expected = Buffer.from(sign(body, secret));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    return null;
  }
  try {
    const payload = JSON.parse(
      Buffer.from(body, 'base64url').toString(),
    ) as Partial<Payload>;
    if (
      typeof payload.sub !== 'number' ||
      typeof payload.exp !== 'number' ||
      payload.exp * 1000 <= now
    ) {
      return null;
    }
    return payload.sub;
  } catch {
    return null;
  }
}
