import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { toApiError } from './api-error.js';

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const error = toApiError(exception);
    if (error.statusCode >= 500 && !(exception instanceof HttpException)) {
      this.logger.error(exception);
    }
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(error.statusCode)
      .json(error);
  }
}
