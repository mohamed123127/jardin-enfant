import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { toApiError } from './api-error.js';
import { validationException } from './configure-app.js';

function prismaError(code: string) {
  return new Prisma.PrismaClientKnownRequestError('boom', {
    code,
    clientVersion: 'test',
  });
}

describe('toApiError', () => {
  it('keeps the status of Nest exceptions', () => {
    expect(toApiError(new NotFoundException('Color 4 not found'))).toEqual({
      statusCode: 404,
      error: 'Not Found',
      message: 'Color 4 not found',
    });
    expect(toApiError(new ConflictException('in use')).statusCode).toBe(409);
  });

  it('joins a list of messages', () => {
    expect(toApiError(new BadRequestException(['a', 'b'])).message).toBe(
      'a, b',
    );
  });

  it('maps a duplicate (P2002) to 409', () => {
    expect(toApiError(prismaError('P2002'))).toMatchObject({
      statusCode: 409,
      error: 'Conflict',
    });
  });

  it('maps a blocked delete (P2003) to 409', () => {
    expect(toApiError(prismaError('P2003')).statusCode).toBe(409);
  });

  it('maps a missing record (P2025) to 404', () => {
    expect(toApiError(prismaError('P2025'))).toMatchObject({
      statusCode: 404,
      error: 'Not Found',
    });
  });

  it('hides unknown errors behind a 500', () => {
    expect(toApiError(new Error('secret detail'))).toEqual({
      statusCode: 500,
      error: 'Internal Server Error',
      message: 'Internal server error',
    });
    expect(toApiError(prismaError('P9999')).statusCode).toBe(500);
  });
});

describe('validationException', () => {
  it('returns a 400 with one entry per field error', () => {
    const error = toApiError(
      validationException([
        { message: 'Too small', path: ['page'] },
        { message: 'Invalid', path: ['items', { key: 0 }, 'name'] },
        { message: 'Required' },
      ]),
    );
    expect(error).toEqual({
      statusCode: 400,
      error: 'Bad Request',
      message: 'Validation failed',
      errors: [
        { path: 'page', message: 'Too small' },
        { path: 'items.0.name', message: 'Invalid' },
        { path: '', message: 'Required' },
      ],
    });
  });
});
