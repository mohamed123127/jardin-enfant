import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthedRequest } from './current-admin.decorator.js';
import { IS_PUBLIC } from './public.decorator.js';
import {
  readCookie,
  SESSION_COOKIE,
  sessionSecret,
} from './session-cookie.js';
import { readToken } from './token.js';

/** Global guard: every route needs an admin session unless it is marked @Public(). */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);

    const token = readCookie(request, SESSION_COOKIE);
    const adminId = token ? readToken(token, sessionSecret()) : null;
    if (adminId !== null) {
      // Checked in the database each time, so a deleted admin is out at once.
      const admin = await this.prisma.admin.findUnique({
        where: { id: adminId },
        select: { id: true, name: true, email: true },
      });
      if (admin) request.admin = admin;
    }

    if (isPublic || request.admin) return true;
    throw new UnauthorizedException('Sign in first');
  }
}
