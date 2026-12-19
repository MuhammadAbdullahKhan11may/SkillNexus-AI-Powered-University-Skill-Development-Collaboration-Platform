import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../src/prisma/prisma.service';
import { bearer, PASSWORD, registerStudent, type TestSession } from './utils/api';
import { createTestApp } from './utils/create-test-app';
import { connectTestDatabase, deleteTestUsers, describeDb } from './utils/test-db';

const DOMAIN = 'match.e2e.test';

describeDb('Phase 3.7 — teammate matching (e2e, skillnexus_test)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  const s: Record<string, TestSession> = {};
  const http = () => request(app.getHttpServer());

  async function student(key: string, name: string, skills: Array<[string, number]>, opts: { education?: string; discoverable?: boolean; interests?: string[] } = {}) {
    const session = await registerStudent(app, `${key}@${DOMAIN}`, name);
    await http().put('/api/profile').set(bearer(session)).send({ education: opts.education ?? 'BS Computer Science', discoverable: opts.discoverable ?? true }).expect(200);
    if (skills.length) {
      await http().put('/api/profile/skills').set(bearer(session)).send({ skills: skills.map(([n, level]) => ({ name: n, level })) }).expect(200);
    }
    if (opts.interests) await http().put('/api/profile/interests').set(bearer(session)).send({ interests: opts.interests }).expect(200);
    s[key] = session;
    return session;
  }

  const ids = (body: Array<{ id: string }>, keys: string[]) => {
    const known = new Map(keys.map((k) => [s[k].userId, k]));
    return body.filter((m) => known.has(m.id)).map((m) => known.get(m.id));
  };
  const CORE = ['alice', 'bilal', 'cara', 'dan', 'hidden', 'noedu', 'gone', 'design', 'viewer'];

  beforeAll(async () => {
    prisma = await connectTestDatabase();
    await deleteTestUsers(prisma, DOMAIN);
    app = await createTestApp({ prisma });

    await student('viewer', 'Vera Viewer', [['React', 3], ['Node.js', 2], ['SQL', 4], ['Python', 1]], { interests: ['Web Development'] });
    await student('alice', 'Alice Ahmed', [['React', 1], ['Node.js', 5], ['SQL', 2]], { interests: ['Web Development', 'Data Science'] });
    await student('bilal', 'Bilal Baig', [['React', 5], ['Docker', 3]]);
    await student('cara', 'Cara Chen', [['React', 2], ['Node.js', 2]]);
    await student('dan', 'Dan Diaz', [['Node.js', 4], ['React', 4]]);
    await student('hidden', 'Hana Hidden', [['React', 3]], { discoverable: false });
    await student('noedu', 'Noor NoEdu', [['React', 3]], { education: '' });
    await student('gone', 'Gul Gone', [['React', 3]]);
    await http().post('/api/auth/deactivate').set(bearer(s.gone)).send({ password: PASSWORD }).expect(204);
    await student('design', 'Dina Design', [['Figma', 4]]);
  });

  afterAll(async () => {
    await deleteTestUsers(prisma, DOMAIN);
    await app?.close();
  });

  it('ranks eligible students by the shared-skills score, highest first, ties by name', async () => {
    const res = await http().get('/api/matches').set(bearer(s.viewer)).query({ limit: 50 }).expect(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(ids(res.body, CORE)).toEqual(['alice', 'cara', 'dan', 'bilal']);
    const byKey = Object.fromEntries(res.body.map((m: { id: string }) => [m.id, m]));
    expect(byKey[s.alice.userId]).toEqual({
      id: s.alice.userId,
      name: 'Alice Ahmed',
      initials: 'AA',
      education: 'BS Computer Science',
      skills: ['React', 'Node.js', 'SQL'],
      score: 75, // 3 shared / 4 viewer skills; proficiency ignored
      explanation: 'Shares 3 of your 4 skills: React, Node.js, SQL. Also interested in Web Development.',
      color: 'purple',
      sharedSkills: ['React', 'Node.js', 'SQL'],
      sharedInterests: ['Web Development'],
    });
    expect(byKey[s.cara.userId].score).toBe(50);
    expect(byKey[s.dan.userId]).toMatchObject({ score: 50, sharedSkills: ['Node.js', 'React'], sharedInterests: [] });
    expect(byKey[s.bilal.userId]).toMatchObject({ score: 25, explanation: 'Shares 1 of your 4 skills: React.' });
    expect(JSON.stringify(res.body)).not.toMatch(/@match\.e2e\.test|email|bio|avatar"|password/);
  });

  it('excludes the caller, deactivated, non-discoverable, incomplete and zero-overlap students', async () => {
    const res = await http().get('/api/matches').set(bearer(s.viewer)).query({ limit: 50 }).expect(200);
    const returned = new Set(res.body.map((m: { id: string }) => m.id));
    for (const key of ['viewer', 'hidden', 'noedu', 'gone', 'design']) expect(returned.has(s[key].userId)).toBe(false);
  });

  it('filters by skill and minimum score', async () => {
    const sql = await http().get('/api/matches').set(bearer(s.viewer)).query({ skill: 'SQL' }).expect(200);
    expect(ids(sql.body, CORE)).toEqual(['alice']);
    const min = await http().get('/api/matches').set(bearer(s.viewer)).query({ minScore: 50, limit: 50 }).expect(200);
    expect(ids(min.body, CORE)).toEqual(['alice', 'cara', 'dan']);
    expect(min.body.every((m: { score: number }) => m.score >= 50)).toBe(true);
    await http().get('/api/matches').set(bearer(s.viewer)).query({ minScore: 0 }).expect(422);
  });

  it('defaults to 10 results, paginates consistently and reports X-Total-Count', async () => {
    for (let i = 0; i < 8; i++) await student(`extra${i}`, `Extra Student ${i}`, [['React', 2]]);
    const first = await http().get('/api/matches').set(bearer(s.viewer)).expect(200);
    expect(first.body).toHaveLength(10);
    expect(Number(first.headers['x-total-count'])).toBeGreaterThanOrEqual(12);

    const six = await http().get('/api/matches').set(bearer(s.viewer)).query({ limit: 6 }).expect(200);
    const a = await http().get('/api/matches').set(bearer(s.viewer)).query({ limit: 3, offset: 0 }).expect(200);
    const b = await http().get('/api/matches').set(bearer(s.viewer)).query({ limit: 3, offset: 3 }).expect(200);
    expect([...a.body, ...b.body].map((m: { id: string }) => m.id)).toEqual(six.body.map((m: { id: string }) => m.id));
    const scores = first.body.map((m: { score: number }) => m.score);
    expect(scores).toEqual([...scores].sort((x, y) => y - x));
    await http().get('/api/matches').set(bearer(s.viewer)).query({ limit: 51 }).expect(422);
  });

  it('returns one student’s match details, 404 for ineligible students or the caller', async () => {
    const alice = await http().get(`/api/matches/${s.alice.userId}`).set(bearer(s.viewer)).expect(200);
    expect(alice.body).toMatchObject({ score: 75, sharedSkills: ['React', 'Node.js', 'SQL'] });
    const design = await http().get(`/api/matches/${s.design.userId}`).set(bearer(s.viewer)).expect(200);
    expect(design.body).toMatchObject({ score: 0, sharedSkills: [], explanation: 'No shared skills yet.' });
    for (const key of ['hidden', 'noedu', 'gone', 'viewer']) {
      await http().get(`/api/matches/${s[key].userId}`).set(bearer(s.viewer)).expect(404);
    }
    await http().get('/api/matches/not-a-uuid').set(bearer(s.viewer)).expect(422);
  });

  it('a student without skills has no matches; unauthenticated requests are rejected', async () => {
    const empty = await registerStudent(app, `empty@${DOMAIN}`);
    const res = await http().get('/api/matches').set(bearer(empty)).expect(200);
    expect(res.body).toEqual([]);
    expect(res.headers['x-total-count']).toBe('0');
    await http().get('/api/matches').expect(401);
    await http().get(`/api/matches/${s.alice.userId}`).expect(401);
  });

  it('suggests collaboration projects that need the caller’s skills', async () => {
    const created = await http()
      .post('/api/projects')
      .set(bearer(s.alice))
      .send({ title: 'MTX Study Buddy', description: 'Pair programming sessions for SQL practice.', category: 'Web Development', skills: ['SQL', 'Excel'] })
      .expect(201);
    const res = await http().get('/api/matches/projects').set(bearer(s.viewer)).expect(200);
    const mine = res.body.find((p: { id: string }) => p.id === created.body.id);
    expect(mine).toMatchObject({ matchingSkills: ['SQL'], skillCoverage: 50, ownerActive: true });
  });
});
