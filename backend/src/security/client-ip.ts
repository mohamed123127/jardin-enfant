import { timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import type { Request } from 'express';

/** Shared secret the store and dashboard servers send, so their forwarded client IP is trusted. */
export const INTERNAL_KEY_HEADER = 'x-internal-key';
/** The visitor's IP, as seen by the store or dashboard server. Read only with a valid internal key. */
export const CLIENT_IP_HEADER = 'x-client-ip';

export interface ClientIdentity {
  /** The IP to count limits against, or null for a trusted server call with no visitor behind it. */
  ip: string | null;
  /** The request came from our own store or dashboard server. */
  internal: boolean;
}

function header(request: Request, name: string): string | undefined {
  const value = request.headers[name];
  return Array.isArray(value) ? value[0] : value;
}

export function isInternal(request: Request, secret: string | undefined): boolean {
  const sent = header(request, INTERNAL_KEY_HEADER);
  if (!secret || !sent) return false;
  const a = Buffer.from(sent);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Who is calling. A direct caller is known by request.ip, which Express reads
 * from X-Forwarded-For only as far as `trust proxy` allows (Railway's edge).
 * A call from our own server carries the visitor's IP in x-client-ip, and that
 * header counts only with the internal key, so a visitor cannot pick their own IP.
 */
export function identify(request: Request, secret: string | undefined): ClientIdentity {
  if (isInternal(request, secret)) {
    const forwarded = header(request, CLIENT_IP_HEADER)?.trim();
    return { ip: forwarded && isIP(forwarded) ? forwarded : null, internal: true };
  }
  return { ip: request.ip ?? request.socket.remoteAddress ?? 'unknown', internal: false };
}
