import type { ErrorResponse } from './api-error.types';
import { defaultMessageFor } from './api-error.types';

/**
 * Maps Prisma errors to safe HTTP responses without leaking database internals
 * (table/column names, constraint names, SQL, connection strings).
 *
 * Errors are recognised structurally (by `name` / `code`) so this module does
 * not depend on the generated client, which has no models yet.
 */
const CONNECTIVITY_CODES = new Set(['P1000', 'P1001', 'P1002', 'P1003', 'P1008', 'P1010', 'P1011', 'P1017', 'P2024']);

const PRISMA_ERROR_NAMES = new Set([
  'PrismaClientKnownRequestError',
  'PrismaClientUnknownRequestError',
  'PrismaClientRustPanicError',
  'PrismaClientInitializationError',
  'PrismaClientValidationError',
  'DriverAdapterError',
]);

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function isPrismaError(error: unknown): boolean {
  return isObject(error) && typeof error.name === 'string' && PRISMA_ERROR_NAMES.has(error.name);
}

export function mapPrismaError(error: unknown): ErrorResponse | null {
  if (!isPrismaError(error)) return null;
  const { name, code } = error as { name: string; code?: unknown };

  if (name === 'PrismaClientInitializationError' || name === 'DriverAdapterError') {
    return respond(503);
  }

  if (name === 'PrismaClientKnownRequestError' && typeof code === 'string') {
    if (CONNECTIVITY_CODES.has(code)) return respond(503);
    switch (code) {
      case 'P2002':
        return respond(409, 'A record with these details already exists.');
      case 'P2003':
        return respond(409, 'The operation conflicts with related records.');
      case 'P2025':
        return respond(404, 'The requested record was not found.');
      default:
        return respond(500);
    }
  }

  return respond(500);
}

function respond(status: number, message?: string): ErrorResponse {
  return { status, body: { detail: message ?? defaultMessageFor(status) } };
}
