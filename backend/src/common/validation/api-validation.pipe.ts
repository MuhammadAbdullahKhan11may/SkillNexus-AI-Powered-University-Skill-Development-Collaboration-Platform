import { ValidationPipe, type ArgumentMetadata, type ValidationError } from '@nestjs/common';
import { ApiException } from '../errors/api.exception';
import type { ErrorDetailItem, ErrorLocation } from '../errors/api-error.types';

/** Internal marker carrying raw class-validator errors out of ValidationPipe. */
class RequestValidationFailed extends Error {
  constructor(readonly errors: ValidationError[]) {
    super('Request validation failed');
  }
}

/** FastAPI location names for each Nest parameter source. */
function locationOf(metadata: ArgumentMetadata): string {
  switch (metadata.type) {
    case 'body':
      return 'body';
    case 'query':
      return 'query';
    case 'param':
      return 'path';
    default:
      return 'body';
  }
}

function pathSegment(property: string): string | number {
  return /^\d+$/.test(property) ? Number(property) : property;
}

/**
 * Flattens nested class-validator errors into FastAPI-style items. One item
 * per invalid field (its first failed constraint), e.g.
 *   { loc: ['body', 'skills', 0, 'level'], msg: 'level must not be greater than 5' }
 */
export function toDetailItems(errors: ValidationError[], parent: ErrorLocation): ErrorDetailItem[] {
  const items: ErrorDetailItem[] = [];
  for (const error of errors) {
    const loc = error.property ? [...parent, pathSegment(error.property)] : [...parent];
    const messages = Object.values(error.constraints ?? {});
    if (messages.length > 0) {
      items.push({ loc, msg: messages[0] });
    }
    if (error.children?.length) {
      items.push(...toDetailItems(error.children, loc));
    }
  }
  return items;
}

/**
 * Global validation pipe (class-validator + class-transformer). Unknown
 * properties are stripped; invalid input produces HTTP 422 with
 * `{ detail: [{ loc, msg }] }`, matching the frontend's FastAPI-style parser.
 */
export class ApiValidationPipe extends ValidationPipe {
  constructor() {
    super({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: false,
      forbidUnknownValues: true,
      stopAtFirstError: false,
      validationError: { target: false, value: false },
      exceptionFactory: (errors) => new RequestValidationFailed(errors),
    });
  }

  override async transform(value: unknown, metadata: ArgumentMetadata): Promise<unknown> {
    try {
      return await super.transform(value, metadata);
    } catch (error) {
      if (error instanceof RequestValidationFailed) {
        const location = locationOf(metadata);
        const items = toDetailItems(error.errors, [location]);
        throw ApiException.validation(
          items.length > 0 ? items : [{ loc: [location], msg: 'Invalid request payload.' }],
        );
      }
      throw error;
    }
  }
}
