import { HttpException, HttpStatus } from '@nestjs/common';
import type { ErrorDetail, ErrorDetailItem, ErrorLocation } from './api-error.types';
import { defaultMessageFor } from './api-error.types';

/**
 * The application's own exception type. Its `detail` is sent to the client
 * verbatim in the FastAPI-compatible shape, for any status code (including 5xx
 * such as a deliberate 503 from an unavailable upstream service).
 */
export class ApiException extends HttpException {
  readonly detail: ErrorDetail;

  constructor(status: number, detail?: ErrorDetail) {
    const resolved = detail ?? defaultMessageFor(status);
    super({ detail: resolved }, status);
    this.detail = resolved;
  }

  /** 422 with field-level errors. */
  static validation(items: ErrorDetailItem[]): ApiException {
    return new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, items);
  }

  /** Single field error, e.g. `ApiException.field(409, ['body', 'email'], 'Email already registered.')`. */
  static field(status: number, loc: ErrorLocation, msg: string): ApiException {
    return new ApiException(status, [{ loc, msg }]);
  }

  static badRequest(detail?: ErrorDetail) {
    return new ApiException(HttpStatus.BAD_REQUEST, detail);
  }
  static unauthorized(detail?: ErrorDetail) {
    return new ApiException(HttpStatus.UNAUTHORIZED, detail);
  }
  static forbidden(detail?: ErrorDetail) {
    return new ApiException(HttpStatus.FORBIDDEN, detail);
  }
  static notFound(detail?: ErrorDetail) {
    return new ApiException(HttpStatus.NOT_FOUND, detail);
  }
  static conflict(detail?: ErrorDetail) {
    return new ApiException(HttpStatus.CONFLICT, detail);
  }
  static payloadTooLarge(detail?: ErrorDetail) {
    return new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, detail);
  }
  static tooManyRequests(detail?: ErrorDetail) {
    return new ApiException(HttpStatus.TOO_MANY_REQUESTS, detail);
  }
  static serviceUnavailable(detail?: ErrorDetail) {
    return new ApiException(HttpStatus.SERVICE_UNAVAILABLE, detail);
  }
}
