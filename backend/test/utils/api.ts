import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';

export const PASSWORD = 'Correct-Horse-9';

export interface TestSession {
  token: string;
  userId: string;
  email: string;
}

/** Registers a student through the real endpoint and returns its session. */
export async function registerStudent(
  app: NestExpressApplication,
  email: string,
  name = 'Test Student',
  password = PASSWORD,
): Promise<TestSession> {
  const res = await request(app.getHttpServer()).post('/api/auth/register').send({ name, email, password });
  if (res.status !== 201) throw new Error(`register ${email} failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { token: res.body.access_token, userId: res.body.user.id, email: res.body.user.email };
}

export const bearer = (session: TestSession | string) => ({
  Authorization: `Bearer ${typeof session === 'string' ? session : session.token}`,
});

/** Smallest valid PNG / JPEG headers, enough for signature checks. */
export const PNG_DATA_URL = `data:image/png;base64,${Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]).toString('base64')}`;
export const JPEG_DATA_URL = `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16]).toString('base64')}`;
