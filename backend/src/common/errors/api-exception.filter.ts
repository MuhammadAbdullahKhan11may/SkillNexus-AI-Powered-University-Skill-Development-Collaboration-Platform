import { Catch, Logger, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import type { Request, Response } from 'express';
import { toErrorResponse } from './error-response';

/**
 * Global filter: every error leaving a route handler, guard, pipe or
 * interceptor is returned in the FastAPI-compatible `{ detail }` shape.
 * Server errors are logged with their stack on the server only.
 */
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('ApiExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const response = http.getResponse<Response>();
    const request = http.getRequest<Request>();
    const { status, body } = toErrorResponse(exception);

    if (status >= 500) {
      const trace = exception instanceof Error ? exception.stack : String(exception);
      this.logger.error(`${request.method} ${request.originalUrl} -> ${status}`, trace);
    }

    if (response.headersSent) return;
    response.status(status).json(body);
  }
}
