import { randomBytes } from 'node:crypto';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { LIMITS } from '../security/security.module.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CurrentAdmin, type SessionAdmin } from './current-admin.decorator.js';
import { loginSchema, type LoginDto } from './auth.schema.js';
import { hashPassword, verifyPassword } from './password.js';
import { Public } from './public.decorator.js';
import { cookieOptions, SESSION_COOKIE, sessionSecret } from './session-cookie.js';
import { createToken } from './token.js';

// A valid hash of a random password, checked when the email is unknown.
const DUMMY_HASH = await hashPassword(randomBytes(16).toString('hex'));

@Controller('auth')
export class AuthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Throttle(LIMITS.login)
  @Post('login')
  @HttpCode(200)
  async login(
    @Body({ schema: loginSchema }) dto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const admin = await this.prisma.admin.findUnique({
      where: { email: dto.email },
    });
    // One answer for an unknown email and a wrong password. The hash is checked
    // either way, so the response time does not tell which emails exist.
    const valid = await verifyPassword(dto.password, admin?.passwordHash ?? DUMMY_HASH);
    if (!admin || !valid) {
      throw new UnauthorizedException('Wrong email or password');
    }
    response.cookie(
      SESSION_COOKIE,
      createToken(admin.id, sessionSecret()),
      cookieOptions(),
    );
    return { id: admin.id, name: admin.name, email: admin.email };
  }

  @Post('logout')
  @HttpCode(204)
  logout(@Res({ passthrough: true }) response: Response) {
    response.clearCookie(SESSION_COOKIE, { ...cookieOptions(), maxAge: undefined });
  }

  @Get('me')
  me(@CurrentAdmin() admin: SessionAdmin) {
    return admin;
  }
}
