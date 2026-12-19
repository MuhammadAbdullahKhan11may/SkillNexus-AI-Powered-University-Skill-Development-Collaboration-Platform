import { Logger } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { toErrorResponse } from './error-response';

const logger = new Logger('BodyParser');

/**
 * Express error-handling middleware registered directly after the JSON body
 * parser. Body-parser failures (413 too large, 400 malformed JSON, ...) happen
 * before Nest's router, so Nest exception filters never see them; this keeps
 * their responses in the same `{ detail }` format.
 */
export function bodyParserErrorHandler(
  error: unknown,
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  if (response.headersSent) {
    next(error);
    return;
  }
  const { status, body } = toErrorResponse(error);
  if (status >= 500) {
    logger.error(
      `${request.method} ${request.originalUrl} -> ${status}`,
      error instanceof Error ? error.stack : String(error),
    );
  }
  response.status(status).json(body);
}
