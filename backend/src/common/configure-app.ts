import {
  BadRequestException,
  INestApplication,
  StandardSchemaValidationPipe,
} from '@nestjs/common';
import type { Express } from 'express';
import { securityMiddleware } from '../security/security.middleware.js';
import { ApiExceptionFilter } from './api-exception.filter.js';
import type { FieldError } from './api-error.js';

export function validationException(
  issues: readonly {
    message: string;
    path?: readonly (PropertyKey | { key: PropertyKey })[];
  }[],
) {
  const errors: FieldError[] = issues.map((issue) => ({
    path: (issue.path ?? [])
      .map((s) => String(typeof s === 'object' ? s.key : s))
      .join('.'),
    message: issue.message,
  }));
  return new BadRequestException({ message: 'Validation failed', errors });
}

/** Shared by main.ts and the tests so both run the same pipe and error shape. */
export function configureApp(app: INestApplication) {
  const express = app.getHttpAdapter().getInstance() as Express;
  express.disable('x-powered-by');
  // Railway's edge is the one proxy in front: request.ip is the address it saw,
  // and an X-Forwarded-For the client wrote itself is ignored.
  express.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS ?? 1));
  // Registered before Nest's body parser and routes, so floods and scanners stop here.
  app.use(
    securityMiddleware({
      internalKey: process.env.INTERNAL_API_KEY,
      limitsEnabled: () => process.env.RATE_LIMIT !== 'off',
      hsts: process.env.NODE_ENV === 'production',
    }),
  );
  app.useGlobalPipes(
    new StandardSchemaValidationPipe({ exceptionFactory: validationException }),
  );
  app.useGlobalFilters(new ApiExceptionFilter());
}
