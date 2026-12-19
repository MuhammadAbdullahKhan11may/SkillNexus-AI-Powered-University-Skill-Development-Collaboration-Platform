import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  InternalServerErrorException,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiException } from './api.exception';
import { toErrorResponse } from './error-response';

describe('toErrorResponse', () => {
  it.each([
    [400, ApiException.badRequest('Choose a target career.'), 'Choose a target career.'],
    [401, ApiException.unauthorized(), 'Not authenticated.'],
    [403, ApiException.forbidden('This account is deactivated.'), 'This account is deactivated.'],
    [404, ApiException.notFound('Project not found.'), 'Project not found.'],
    [409, ApiException.conflict(), 'The request conflicts with the current state of the resource.'],
    [413, ApiException.payloadTooLarge(), 'Request body is too large.'],
    [429, ApiException.tooManyRequests(), 'Too many requests. Please try again later.'],
    [503, ApiException.serviceUnavailable('Roadmap generation is unavailable. Try again.'), 'Roadmap generation is unavailable. Try again.'],
  ])('maps ApiException %i to { detail }', (status, exception, detail) => {
    expect(toErrorResponse(exception)).toEqual({ status, body: { detail } });
  });

  it('passes field-level 422 details through unchanged', () => {
    const items = [{ loc: ['body', 'email'], msg: 'Invalid email address' }];
    expect(toErrorResponse(ApiException.validation(items))).toEqual({ status: 422, body: { detail: items } });
  });

  it('supports field errors with other statuses (e.g. 409 duplicate email)', () => {
    expect(toErrorResponse(ApiException.field(409, ['body', 'email'], 'Email already registered.'))).toEqual({
      status: 409,
      body: { detail: [{ loc: ['body', 'email'], msg: 'Email already registered.' }] },
    });
  });

  it('uses messages from NestJS built-in client exceptions', () => {
    expect(toErrorResponse(new NotFoundException('Project not found.'))).toEqual({
      status: 404,
      body: { detail: 'Project not found.' },
    });
    expect(toErrorResponse(new UnauthorizedException()).body.detail).toBe('Unauthorized');
    expect(toErrorResponse(new ForbiddenException()).status).toBe(403);
    expect(toErrorResponse(new BadRequestException(['a is bad', 'b is bad'])).body.detail).toBe('a is bad; b is bad');
  });

  it('replaces framework messages for 429 and 5xx with safe defaults', () => {
    expect(toErrorResponse(new HttpException('ThrottlerException: Too Many Requests', 429))).toEqual({
      status: 429,
      body: { detail: 'Too many requests. Please try again later.' },
    });
    expect(toErrorResponse(new InternalServerErrorException('db password is hunter2'))).toEqual({
      status: 500,
      body: { detail: 'Internal server error.' },
    });
    expect(toErrorResponse(new ServiceUnavailableException('upstream host 10.0.0.5 down')).body.detail).toBe(
      'Service temporarily unavailable. Please try again later.',
    );
  });

  it('hides unexpected errors behind a generic 500', () => {
    const error = new Error('relation "users" does not exist at /srv/app/secret.ts:42');
    const response = toErrorResponse(error);
    expect(response).toEqual({ status: 500, body: { detail: 'Internal server error.' } });
    expect(JSON.stringify(response)).not.toMatch(/users|secret|stack/);
    expect(toErrorResponse('a thrown string')).toEqual({ status: 500, body: { detail: 'Internal server error.' } });
    expect(toErrorResponse(undefined).status).toBe(500);
  });

  it('maps body-parser errors', () => {
    expect(toErrorResponse({ status: 413, type: 'entity.too.large', expose: true })).toEqual({
      status: 413,
      body: { detail: 'Request body is too large.' },
    });
    expect(toErrorResponse({ status: 400, type: 'entity.parse.failed', expose: true })).toEqual({
      status: 400,
      body: { detail: 'Malformed JSON request body.' },
    });
    expect(toErrorResponse({ status: 500, expose: false, message: 'internal' })).toEqual({
      status: 500,
      body: { detail: 'Internal server error.' },
    });
  });

  it('maps Prisma errors without leaking database internals', () => {
    const known = (code: string) =>
      Object.assign(new Error(`Unique constraint failed on the fields: (\`email\`) in table users`), {
        name: 'PrismaClientKnownRequestError',
        code,
        meta: { target: ['email'] },
      });
    expect(toErrorResponse(known('P2002'))).toEqual({
      status: 409,
      body: { detail: 'A record with these details already exists.' },
    });
    expect(toErrorResponse(known('P2025')).status).toBe(404);
    expect(toErrorResponse(known('P2003')).status).toBe(409);
    expect(toErrorResponse(known('P1001')).status).toBe(503);
    expect(toErrorResponse(known('P9999')).status).toBe(500);
    expect(JSON.stringify(toErrorResponse(known('P2002')))).not.toMatch(/users|email/);

    const init = Object.assign(new Error("Can't reach database server at db:5432"), {
      name: 'PrismaClientInitializationError',
    });
    expect(toErrorResponse(init)).toEqual({
      status: 503,
      body: { detail: 'Service temporarily unavailable. Please try again later.' },
    });
  });
});
