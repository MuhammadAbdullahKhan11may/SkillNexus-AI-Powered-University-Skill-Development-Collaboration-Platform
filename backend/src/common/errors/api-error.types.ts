/**
 * FastAPI-compatible error contract expected by the frontend (src/lib/api.ts):
 *
 *   { "detail": "Human readable message" }
 *   { "detail": [ { "loc": ["body", "email"], "msg": "Invalid email address" } ] }
 *
 * The frontend maps `loc.at(-1)` of each item to a form field.
 */
export type ErrorLocation = Array<string | number>;

export interface ErrorDetailItem {
  loc: ErrorLocation;
  msg: string;
}

export type ErrorDetail = string | ErrorDetailItem[];

export interface ErrorResponseBody {
  detail: ErrorDetail;
}

export interface ErrorResponse {
  status: number;
  body: ErrorResponseBody;
}

/** Generic, safe messages used when no specific message may be shown. */
export const DEFAULT_ERROR_MESSAGES: Readonly<Record<number, string>> = {
  400: 'Bad request.',
  401: 'Not authenticated.',
  403: 'You do not have permission to perform this action.',
  404: 'Not found.',
  405: 'Method not allowed.',
  409: 'The request conflicts with the current state of the resource.',
  413: 'Request body is too large.',
  415: 'Unsupported media type.',
  422: 'Validation failed.',
  429: 'Too many requests. Please try again later.',
  500: 'Internal server error.',
  503: 'Service temporarily unavailable. Please try again later.',
};

export function defaultMessageFor(status: number): string {
  if (DEFAULT_ERROR_MESSAGES[status]) return DEFAULT_ERROR_MESSAGES[status];
  return status >= 500 ? DEFAULT_ERROR_MESSAGES[500] : DEFAULT_ERROR_MESSAGES[400];
}
