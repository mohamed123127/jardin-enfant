import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

export interface SessionAdmin {
  id: number;
  name: string;
  email: string;
}

export type AuthedRequest = Request & { admin?: SessionAdmin };

/** The signed-in admin, or undefined on a public route with no session. */
export const CurrentAdmin = createParamDecorator(
  (_: unknown, context: ExecutionContext): SessionAdmin | undefined =>
    context.switchToHttp().getRequest<AuthedRequest>().admin,
);
