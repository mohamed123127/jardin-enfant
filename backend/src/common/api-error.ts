import { HttpException, HttpStatus } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';

export interface FieldError {
  path: string;
  message: string;
}

export interface ApiErrorBody {
  statusCode: number;
  error: string;
  message: string;
  errors?: FieldError[];
}

const REASONS: Record<number, string> = {
  400: 'Bad Request',
  404: 'Not Found',
  409: 'Conflict',
  422: 'Unprocessable Entity',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
  502: 'Bad Gateway',
  503: 'Service Unavailable',
};

function body(statusCode: number, message: string, errors?: FieldError[]) {
  const result: ApiErrorBody = {
    statusCode,
    error: REASONS[statusCode] ?? HttpStatus[statusCode] ?? 'Error',
    message,
  };
  if (errors) result.errors = errors;
  return result;
}

/** Turns any thrown value into the one error shape every endpoint returns. */
export function toApiError(exception: unknown): ApiErrorBody {
  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    const response = exception.getResponse();
    if (typeof response === 'string') return body(status, response);
    const { message, errors } = response as {
      message?: string | string[];
      errors?: FieldError[];
    };
    const text = Array.isArray(message)
      ? message.join(', ')
      : (message ?? exception.message);
    return body(status, text, errors);
  }

  if (exception instanceof Prisma.PrismaClientKnownRequestError) {
    switch (exception.code) {
      case 'P2002':
        return body(409, 'A record with the same value already exists');
      case 'P2003':
      case 'P2014':
        return body(409, 'The record is still used by another record');
      case 'P2025':
        return body(404, 'Record not found');
    }
  }

  return body(500, 'Internal server error');
}
