import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { createTestApp } from './utils/create-test-app';

describe('Application foundation (e2e)', () => {
  let app: NestExpressApplication;
  const isDatabaseReachable = jest.fn<Promise<boolean>, []>();

  beforeAll(async () => {
    app = await createTestApp({ prisma: { isDatabaseReachable } });
  });

  afterAll(async () => {
    await app.close();
  });

  describe('startup', () => {
    it('boots the Nest application and serves HTTP', async () => {
      isDatabaseReachable.mockResolvedValueOnce(true);
      await request(app.getHttpServer()).get('/api/health').expect(200);
    });

    it('does not advertise the framework', async () => {
      isDatabaseReachable.mockResolvedValueOnce(true);
      const res = await request(app.getHttpServer()).get('/api/health');
      expect(res.headers['x-powered-by']).toBeUndefined();
    });
  });

  describe('GET /api/health', () => {
    it('reports the database as up', async () => {
      isDatabaseReachable.mockResolvedValueOnce(true);
      const res = await request(app.getHttpServer()).get('/api/health').expect(200);
      expect(res.body).toEqual({ status: 'ok', database: 'up', timestamp: expect.any(String) });
      expect(Number.isNaN(Date.parse(res.body.timestamp))).toBe(false);
    });

    it('stays 200 and reports the database as down when unreachable', async () => {
      isDatabaseReachable.mockResolvedValueOnce(false);
      const res = await request(app.getHttpServer()).get('/api/health').expect(200);
      expect(res.body).toMatchObject({ status: 'ok', database: 'down' });
    });
  });

  describe('global /api prefix', () => {
    it('does not serve routes without the prefix', async () => {
      const res = await request(app.getHttpServer()).get('/health').expect(404);
      expect(res.body).toEqual({ detail: expect.any(String) });
    });

    it('returns FastAPI-style 404s for unknown API routes', async () => {
      const res = await request(app.getHttpServer()).get('/api/does-not-exist').expect(404);
      expect(res.headers['content-type']).toMatch(/application\/json/);
      expect(res.body).toEqual({ detail: expect.any(String) });
    });
  });

  describe('Swagger', () => {
    it('serves Swagger UI at /api/docs', async () => {
      const res = await request(app.getHttpServer()).get('/api/docs').redirects(1).expect(200);
      expect(res.headers['content-type']).toMatch(/text\/html/);
      expect(res.text).toMatch(/swagger/i);
    });

    it('serves the OpenAPI document including the health endpoint', async () => {
      const res = await request(app.getHttpServer()).get('/api/docs/openapi.json').expect(200);
      expect(res.body.openapi).toMatch(/^3\./);
      expect(res.body.info.title).toBe('SkillNexus API');
      expect(Object.keys(res.body.paths)).toContain('/api/health');
    });
  });

  describe('CORS', () => {
    it('allows the configured frontend origin', async () => {
      const res = await request(app.getHttpServer())
        .options('/api/health')
        .set('Origin', 'http://localhost:5173')
        .set('Access-Control-Request-Method', 'PATCH')
        .set('Access-Control-Request-Headers', 'authorization,content-type')
        .expect(204);
      expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
      expect(res.headers['access-control-allow-methods']).toContain('PATCH');
      expect(res.headers['access-control-allow-headers']).toMatch(/authorization/i);
      expect(res.headers['access-control-allow-credentials']).toBeUndefined();
    });

    it('does not allow other origins', async () => {
      isDatabaseReachable.mockResolvedValueOnce(true);
      const res = await request(app.getHttpServer()).get('/api/health').set('Origin', 'https://evil.example');
      expect(res.headers['access-control-allow-origin']).toBeUndefined();
    });
  });
});
