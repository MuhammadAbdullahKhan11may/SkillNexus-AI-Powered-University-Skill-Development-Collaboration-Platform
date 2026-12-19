import type { TransformFnParams } from 'class-transformer';

/** Trims and lowercases e-mail addresses so lookups and uniqueness are case-insensitive. */
export const normalizeEmail = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

/** Trims surrounding whitespace from string input. */
export const trimString = ({ value }: TransformFnParams): unknown => (typeof value === 'string' ? value.trim() : value);

/** Parses an optional query-string integer; leaves invalid input for the validator to reject. */
export const toInt = ({ value }: TransformFnParams): unknown => {
  if (value === undefined || value === '') return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : value;
};

/** Parses a query-string boolean ("true"/"false"). */
export const toBool = ({ value }: TransformFnParams): unknown => {
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value;
};
