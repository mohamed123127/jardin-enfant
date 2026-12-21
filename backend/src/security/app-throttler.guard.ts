import { ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Request } from 'express';
import { identify } from './client-ip.js';

/**
 * The throttler, counting per visitor. A call from the store or dashboard server
 * is counted against the visitor's IP it forwards, not against the server's own IP,
 * otherwise every shopper would share one counter.
 */
@Injectable()
export class AppThrottlerGuard extends ThrottlerGuard {
  protected override async shouldSkip(context: ExecutionContext): Promise<boolean> {
    if (process.env.RATE_LIMIT === 'off') return true;
    const request = context.switchToHttp().getRequest<Request>();
    return identify(request, process.env.INTERNAL_API_KEY).ip === null;
  }

  protected override async getTracker(request: Record<string, any>): Promise<string> {
    return identify(request as Request, process.env.INTERNAL_API_KEY).ip ?? 'internal';
  }
}
