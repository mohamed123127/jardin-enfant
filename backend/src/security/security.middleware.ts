import { Logger } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { identify } from './client-ip.js';
import { RateLimiter } from './rate-limiter.js';

/**
 * Paths no route of this API will ever have: they are vulnerability scanners
 * looking for WordPress, PHP admin tools, leaked .env or .git files.
 */
const SCANNER_PATH =
  /\.(php\d?|aspx?|jsp|cgi|env|ini|sql|bak|old|swp|git|ya?ml|xml)(\/|$)|\/(wp-|wordpress|xmlrpc|phpmyadmin|pma\/|cgi-bin|vendor\/|\.git|\.env|\.aws|\.ssh|\.vscode|\.DS_Store|actuator|boaform|HNAP1|owa\/)/i;

/** Attack tools that announce themselves. Real browsers and our own servers never send these. */
const SCANNER_AGENT =
  /sqlmap|nikto|nuclei|masscan|zgrab|wpscan|dirbuster|gobuster|feroxbuster|ffuf|nmap|acunetix|netsparker|jorgee|libwww-perl/i;

export interface SecurityOptions {
  /** The shared secret of the store and dashboard servers (INTERNAL_API_KEY). */
  internalKey: string | undefined;
  /** Rate limits and bans are checked only while this returns true (the tests turn them off). */
  limitsEnabled: () => boolean;
  /** Requests per minute one IP may send, all routes together. */
  perMinute?: number;
  /** Scanner hits allowed in the strike window before the IP is banned. */
  strikes?: number;
  strikeWindowMs?: number;
  banMs?: number;
  hsts?: boolean;
}

/**
 * Runs before routing, body parsing and the auth guard, so a flood or a scanner
 * costs a map lookup and never reaches the database.
 */
export function securityMiddleware(options: SecurityOptions) {
  const {
    internalKey,
    limitsEnabled,
    perMinute = 600,
    strikes = 5,
    strikeWindowMs = 10 * 60_000,
    banMs = 60 * 60_000,
    hsts = false,
  } = options;
  const logger = new Logger('Security');
  const traffic = new RateLimiter();
  const strikesByIp = new RateLimiter();
  const bans = new RateLimiter();
  // Forget expired windows now and then. unref: this timer never keeps the process alive.
  setInterval(() => {
    const now = Date.now();
    traffic.sweep(now);
    strikesByIp.sweep(now);
    bans.sweep(now);
  }, 60_000).unref();

  const reject = (res: Response, status: number, message: string, retryAfter?: number) => {
    if (retryAfter) res.setHeader('Retry-After', String(retryAfter));
    res.status(status).json({
      statusCode: status,
      error: status === 429 ? 'Too Many Requests' : status === 403 ? 'Forbidden' : 'Not Found',
      message,
    });
  };

  return (req: Request, res: Response, next: NextFunction) => {
    // A JSON API: nothing here should be framed, sniffed or run as a page.
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
    if (hsts) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }

    const { ip } = identify(req, internalKey);
    const scanner =
      SCANNER_PATH.test(req.path) || SCANNER_AGENT.test(req.headers['user-agent'] ?? '');

    // A trusted server call with no visitor behind it (a build, a script) is not limited.
    if (ip === null || !limitsEnabled()) {
      return scanner ? reject(res, 404, 'Not found') : next();
    }

    const ban = bans.isOver(ip, 1);
    if (!ban.allowed) return reject(res, 403, 'Forbidden', ban.retryAfter);

    if (scanner) {
      if (!strikesByIp.hit(ip, strikes, strikeWindowMs).allowed) {
        bans.hit(ip, 1, banMs);
        logger.warn(`Banned ${ip} for ${banMs / 60_000} min after probing ${req.method} ${req.path}`);
      }
      return reject(res, 404, 'Not found');
    }

    const hit = traffic.hit(ip, perMinute, 60_000);
    if (!hit.allowed) return reject(res, 429, 'Too many requests, slow down', hit.retryAfter);
    next();
  };
}
