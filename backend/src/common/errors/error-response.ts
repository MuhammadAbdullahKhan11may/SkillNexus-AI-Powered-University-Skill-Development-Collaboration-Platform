import { HttpException } from '@nestjs/common';
import { ApiException } from './api.exception';
import type { ErrorDetail, ErrorDetailItem, ErrorResponse } from './api-error.types';
import { defaultMessageFor } from './api-error.types';
import { mapPrismaError } from './prisma-error.mapper';

/** Statuses whose framework-generated messages are always replaced by safe defaults. */
function useDefaultMessage(status: number): boolean {
  return status >= 500 || status === 429;
}

function isDetailItem(value: unknown): value is ErrorDetailItem {
  if (typeof value !== 'object' || value === null) return false;
  const item = value as Record<string, unknown>;
  return (
    Array.isArray(item.loc) &&
    item.loc.every((part) => typeof part === 'string' || typeof part === 'number') &&
    typeof item.msg === 'string'
  );
}

function isErrorDetail(value: unknown): value is ErrorDetail {
  return typeof value === 'string' || (Array.isArray(value) && value.every(isDetailItem));
}

/** Extracts a client-safe message from a NestJS built-in HttpException. */
function messageFromHttpException(exception: HttpException, status: number): string {
  if (useDefaultMessage(status)) return defaultMessageFor(status);
  const response = exception.getResponse();
  if (typeof response === 'string' && response.trim()) return response;
  if (typeof response === 'object' && response !== null) {
    const { message } = response as { message?: unknown };
    if (typeof message === 'string' && message.trim()) return message;
    if (Array.isArray(message) && message.every((m) => typeof m === 'string') && message.length) {
      return message.join('; ');
    }
  }
  return defaultMessageFor(status);
}

/** Errors raised by Express middleware such as body-parser (`http-errors` objects). */
interface HttpLikeError {
  status?: number;
  statusCode?: number;
  type?: string;
  expose?: boolean;
}

const BODY_PARSER_MESSAGES: Readonly<Record<string, string>> = {
  'entity.too.large': 'Request body is too large.',
  'entity.parse.failed': 'Malformed JSON request body.',
  'entity.verify.failed': 'Malformed request body.',
  'request.aborted': 'Request was aborted.',
  'request.size.invalid': 'Request size did not match content length.',
  'stream.encoding.set': 'Malformed request body.',
  'encoding.unsupported': 'Unsupported content encoding.',
  'charset.unsupported': 'Unsupported content charset.',
  'parameters.too.many': 'Too many parameters.',
};

function fromHttpLikeError(error: unknown): ErrorResponse | null {
  if (typeof error !== 'object' || error === null) return null;
  const candidate = error as HttpLikeError;
  const status = candidate.status ?? candidate.statusCode;
  if (typeof status !== 'number' || status < 400 || status > 599) return null;
  // Only client errors flagged as safe to expose keep a specific message.
  if (status < 500 && candidate.expose === true) {
    const message = (candidate.type && BODY_PARSER_MESSAGES[candidate.type]) || defaultMessageFor(status);
    return { status, body: { detail: message } };
  }
  return { status: status >= 500 ? status : 500, body: { detail: defaultMessageFor(status >= 500 ? status : 500) } };
}

/**
 * Converts any thrown value into the FastAPI-compatible `{ detail }` response.
 * Never includes stack traces, SQL, connection details or internal messages
 * for unexpected (non-HTTP) errors.
 */
export function toErrorResponse(exception: unknown): ErrorResponse {
  if (exception instanceof ApiException) {
    return { status: exception.getStatus(), body: { detail: exception.detail } };
  }

  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    const response = exception.getResponse();
    // Honour an explicit `{ detail }` payload for client errors.
    if (
      !useDefaultMessage(status) &&
      typeof response === 'object' &&
      response !== null &&
      isErrorDetail((response as { detail?: unknown }).detail)
    ) {
      return { status, body: { detail: (response as { detail: ErrorDetail }).detail } };
    }
    return { status, body: { detail: messageFromHttpException(exception, status) } };
  }

  const prisma = mapPrismaError(exception);
  if (prisma) return prisma;

  const httpLike = fromHttpLikeError(exception);
  if (httpLike) return httpLike;

  return { status: 500, body: { detail: defaultMessageFor(500) } };
}
