import { Body, Controller, Get, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Type } from 'class-transformer';
import { IsArray, IsEmail, IsInt, IsOptional, IsString, Max, Min, MinLength, ValidateNested } from 'class-validator';
import request from 'supertest';
import { ApiException } from '../src/common/errors/api.exception';
import { createTestApp } from './utils/create-test-app';

// ── Test-only fixtures (mounted only inside this test, never in the app) ──

class SkillInput {
  @IsString()
  name: string;

  @IsInt()
  @Min(1)
  @Max(5)
  level: number;
}

class SampleBody {
  @IsEmail({}, { message: 'Invalid email address' })
  email: string;

  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters.' })
  password: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SkillInput)
  skills?: SkillInput[];
}

class SampleQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number;
}

@Controller('__test__')
class ErrorFixtureController {
  @Post('validation')
  validate(@Body() body: SampleBody) {
    return body;
  }

  @Get('query')
  query(@Query() query: SampleQuery) {
    return query;
  }

  @Get('status/:status')
  status(@Param('status', ParseIntPipe) status: number) {
    throw new ApiException(status, `Example ${status} error.`);
  }

  @Get('crash')
  crash() {
    throw new Error('relation "users" violates something at /srv/secret/file.ts:12');
  }
}

describe('Error response contract (e2e)', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createTestApp({
      prisma: { isDatabaseReachable: async () => true },
      controllers: [ErrorFixtureController],
    });
  });

  afterAll(async () => {
    await app.close();
  });

  describe('422 validation errors', () => {
    it('returns { detail: [{ loc, msg }] } for invalid fields', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/__test__/validation')
        .send({ email: 'not-an-email', password: 'secret12' })
        .expect(422);
      expect(res.body).toEqual({ detail: [{ loc: ['body', 'email'], msg: 'Invalid email address' }] });
    });

    it('reports every invalid field, including nested array items', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/__test__/validation')
        .send({ email: 'x', password: 'short', skills: [{ name: 'Python', level: 9 }] })
        .expect(422);
      expect(res.body.detail).toEqual(
        expect.arrayContaining([
          { loc: ['body', 'email'], msg: 'Invalid email address' },
          { loc: ['body', 'password'], msg: 'Password must be at least 8 characters.' },
          { loc: ['body', 'skills', 0, 'level'], msg: expect.stringMatching(/level/) },
        ]),
      );
      expect(res.body.detail).toHaveLength(3);
    });

    it('treats a missing body as missing fields', async () => {
      const res = await request(app.getHttpServer()).post('/api/__test__/validation').expect(422);
      const fields = res.body.detail.map((item: { loc: unknown[] }) => item.loc.at(-1));
      expect(fields).toEqual(expect.arrayContaining(['email', 'password']));
    });

    it('rejects non-object JSON bodies with a 422', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/__test__/validation')
        .set('Content-Type', 'application/json')
        .send('"just a string"')
        .expect(422);
      expect(Array.isArray(res.body.detail)).toBe(true);
    });

    it('uses the "query" location for query parameters', async () => {
      const res = await request(app.getHttpServer()).get('/api/__test__/query?limit=0').expect(422);
      expect(res.body.detail).toEqual([{ loc: ['query', 'limit'], msg: expect.any(String) }]);
    });

    it('accepts valid input and strips unknown properties', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/__test__/validation')
        .send({ email: 'student@example.edu', password: 'secret123', isAdmin: true })
        .expect(201);
      expect(res.body).toEqual({ email: 'student@example.edu', password: 'secret123' });
    });

    it('is parseable by the frontend client (loc.at(-1) -> field)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/__test__/validation')
        .send({ email: 'bad', password: 'secret123' })
        .expect(422);
      // Same logic as src/lib/api.ts in the frontend.
      const fields: Record<string, string> = {};
      for (const item of res.body.detail) fields[item.loc.at(-1)] = item.msg;
      expect(fields).toEqual({ email: 'Invalid email address' });
    });
  });

  describe('request body errors', () => {
    it('returns 400 { detail } for malformed JSON', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/__test__/validation')
        .set('Content-Type', 'application/json')
        .send('{"email": ')
        .expect(400);
      expect(res.body).toEqual({ detail: 'Malformed JSON request body.' });
    });

    it('returns 413 { detail } for bodies over the limit', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/__test__/validation')
        .set('Content-Type', 'application/json')
        .send(JSON.stringify({ email: 'a@b.co', password: 'x'.repeat(200 * 1024) }))
        .expect(413);
      expect(res.body).toEqual({ detail: 'Request body is too large.' });
    });
  });

  describe('status mapping', () => {
    it.each([400, 401, 403, 404, 409, 413, 422, 429, 503])('returns %i with { detail }', async (status) => {
      const res = await request(app.getHttpServer()).get(`/api/__test__/status/${status}`).expect(status);
      expect(res.headers['content-type']).toMatch(/application\/json/);
      expect(res.body).toEqual({ detail: `Example ${status} error.` });
    });

    it('returns a generic 500 without stack traces or internals', async () => {
      const res = await request(app.getHttpServer()).get('/api/__test__/crash').expect(500);
      expect(res.body).toEqual({ detail: 'Internal server error.' });
      expect(res.text).not.toMatch(/users|secret|\.ts|at /);
    });
  });
});
