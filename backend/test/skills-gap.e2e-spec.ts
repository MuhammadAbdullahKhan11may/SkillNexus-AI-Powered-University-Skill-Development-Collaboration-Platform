import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../src/prisma/prisma.service';
import { bearer, registerStudent, type TestSession } from './utils/api';
import { createTestApp } from './utils/create-test-app';
import { connectTestDatabase, deleteTestUsers, describeDb } from './utils/test-db';

const DOMAIN = 'gap.e2e.test';

describeDb('Phase 3.4 — catalogue, student skills and skill-gap analysis (e2e, skillnexus_test)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let student: TestSession;
  let other: TestSession;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    prisma = await connectTestDatabase();
    await deleteTestUsers(prisma, DOMAIN);
    app = await createTestApp({ prisma });
    student = await registerStudent(app, `student@${DOMAIN}`);
    other = await registerStudent(app, `other@${DOMAIN}`);
  });

  afterAll(async () => {
    await deleteTestUsers(prisma, DOMAIN);
    await app?.close();
  });

  describe('catalogue', () => {
    it('lists the 6 careers in catalogue order with required skills (frontend Career shape)', async () => {
      const res = await http().get('/api/careers').expect(200);
      expect(res.body).toHaveLength(6);
      expect(res.body[0]).toMatchObject({ id: 'data-scientist', title: 'Data Scientist', category: 'Data & AI', color: 'blue', icon: 'chart' });
      expect(res.body[0].required.map((r: { name: string; level: number }) => [r.name, r.level])).toEqual([
        ['Python', 4], ['SQL', 3], ['Statistics', 3], ['Machine Learning', 4], ['Data Visualization', 3],
      ]);
      const filtered = await http().get('/api/careers').query({ category: 'Data & AI' }).expect(200);
      expect(filtered.body.every((c: { category: string }) => c.category === 'Data & AI')).toBe(true);
      const searched = await http().get('/api/careers').query({ search: 'frontend' }).expect(200);
      expect(searched.body.map((c: { id: string }) => c.id)).toContain('frontend');
    });

    it('returns career details and 404 for an unknown career', async () => {
      const res = await http().get('/api/careers/data-scientist').expect(200);
      expect(res.body.required[0]).toEqual({ skillId: expect.any(Number), name: 'Python', level: 4 });
      await http().get('/api/careers/astronaut').expect(404);
    });

    it('paginates, searches and filters skills', async () => {
      const page = await http().get('/api/skills').query({ limit: 5, offset: 25 }).expect(200);
      expect(page.body).toMatchObject({ total: 27, limit: 5, offset: 25 });
      expect(page.body.items).toHaveLength(2);
      const search = await http().get('/api/skills').query({ search: 'SCRIPT' }).expect(200);
      expect(search.body.items.map((s: { name: string }) => s.name).sort()).toEqual(['JavaScript', 'TypeScript']);
      const byCareer = await http().get('/api/skills').query({ careerId: 'data-scientist', limit: 100 }).expect(200);
      expect(byCareer.body.total).toBe(5);
      const bad = await http().get('/api/skills').query({ limit: 101, offset: -1 }).expect(422);
      expect(bad.body.detail.map((d: { loc: string[] }) => d.loc.join('.'))).toEqual(['query.limit', 'query.offset']);
    });

    it('returns skill details, 404 for unknown ids and 422 for invalid ids; lists 8 interests', async () => {
      const python = await prisma.skill.findUniqueOrThrow({ where: { name: 'Python' } });
      const res = await http().get(`/api/skills/${python.id}`).expect(200);
      expect(res.body).toMatchObject({ id: python.id, name: 'Python' });
      expect(res.body.requiredBy).toContainEqual({ careerId: 'data-scientist', careerTitle: 'Data Scientist', requiredLevel: 4 });
      await http().get('/api/skills/99999').expect(404);
      const invalid = await http().get('/api/skills/abc').expect(422);
      expect(invalid.body.detail[0].loc).toEqual(['path', 'skillId']);
      const interests = await http().get('/api/interests').expect(200);
      expect(interests.body).toHaveLength(8);
    });
  });

  describe('student skills', () => {
    it('requires authentication', async () => {
      await http().get('/api/profile/skills').expect(401);
      await http().post('/api/profile/skills').send({ name: 'Python', level: 3 }).expect(401);
    });

    it('adds, updates, lists and removes skills with the 1–5 scale and no duplicates', async () => {
      const s = await registerStudent(app, `crud@${DOMAIN}`);
      const added = await http().post('/api/profile/skills').set(bearer(s)).send({ name: 'Python', level: 3 }).expect(201);
      expect(added.body).toEqual([{ skillId: expect.any(Number), name: 'Python', level: 3 }]);
      const pythonId = added.body[0].skillId;

      const dup = await http().post('/api/profile/skills').set(bearer(s)).send({ name: 'Python', level: 4 }).expect(409);
      expect(dup.body.detail[0].loc).toEqual(['body', 'name']);
      await http().post('/api/profile/skills').set(bearer(s)).send({ name: 'Basket Weaving', level: 3 }).expect(422);
      for (const level of [0, 6, 2.5, '3']) {
        await http().post('/api/profile/skills').set(bearer(s)).send({ name: 'SQL', level }).expect(422);
      }

      await http().post('/api/profile/skills').set(bearer(s)).send({ name: 'SQL', level: 2 }).expect(201);
      const updated = await http().patch(`/api/profile/skills/${pythonId}`).set(bearer(s)).send({ level: 5 }).expect(200);
      expect(updated.body.map((x: { name: string; level: number }) => [x.name, x.level])).toEqual([['Python', 5], ['SQL', 2]]);
      await http().patch(`/api/profile/skills/${pythonId}`).set(bearer(s)).send({ level: 9 }).expect(422);

      const unowned = await prisma.skill.findUniqueOrThrow({ where: { name: 'Docker' } });
      await http().patch(`/api/profile/skills/${unowned.id}`).set(bearer(s)).send({ level: 2 }).expect(404);
      await http().delete(`/api/profile/skills/${pythonId}`).set(bearer(s)).expect(204);
      await http().delete(`/api/profile/skills/${pythonId}`).set(bearer(s)).expect(404);

      const list = await http().get('/api/profile/skills').set(bearer(s)).expect(200);
      expect(list.body.map((x: { name: string }) => x.name)).toEqual(['SQL']);
      expect(await prisma.userSkill.count({ where: { userId: s.userId } })).toBe(1);
    });

    it('PUT /profile/skills replaces the list, returns the profile and rejects duplicates/unknowns', async () => {
      const s = await registerStudent(app, `replace@${DOMAIN}`);
      const res = await http().put('/api/profile/skills').set(bearer(s)).send({ skills: [{ name: 'React', level: 4 }, { name: 'HTML & CSS', level: 3 }] }).expect(200);
      expect(res.body).toMatchObject({ id: s.userId, skills: [{ name: 'React', level: 4 }, { name: 'HTML & CSS', level: 3 }] });
      const bad = await http()
        .put('/api/profile/skills')
        .set(bearer(s))
        .send({ skills: [{ name: 'React', level: 4 }, { name: 'React', level: 2 }, { name: 'Nope', level: 1 }, { name: 'HTML & CSS', level: 7 }] })
        .expect(422);
      expect(bad.body.detail.map((d: { loc: Array<string | number> }) => d.loc)).toEqual([['body', 'skills', 3, 'level']]);
      const dup = await http().put('/api/profile/skills').set(bearer(s)).send({ skills: [{ name: 'React', level: 4 }, { name: 'React', level: 2 }] }).expect(422);
      expect(dup.body.detail).toEqual([{ loc: ['body', 'skills', 1], msg: 'Duplicate skill: React' }]);
    });
  });

  describe('skill-gap analysis', () => {
    let firstId: string;

    it('computes and persists matched / below / missing items and readiness', async () => {
      await http().put('/api/profile/skills').set(bearer(student)).send({ skills: [{ name: 'Python', level: 5 }, { name: 'SQL', level: 2 }, { name: 'React', level: 3 }] }).expect(200);
      const res = await http().post('/api/skill-gap/analyze').set(bearer(student)).send({ careerId: 'data-scientist' }).expect(200);
      expect(res.body).toMatchObject({ careerId: 'data-scientist', careerTitle: 'Data Scientist', percentage: 20, matchedCount: 1, totalCount: 5, current: true, invalidatedAt: null });
      expect(res.body.items.map((i: { name: string; current: number; target: number; status: string }) => [i.name, i.current, i.target, i.status])).toEqual([
        ['Python', 5, 4, 'matched'],
        ['SQL', 2, 3, 'below'],
        ['Statistics', 0, 3, 'missing'],
        ['Machine Learning', 0, 4, 'missing'],
        ['Data Visualization', 0, 3, 'missing'],
      ]);
      firstId = res.body.id;

      const row = await prisma.skillGapAnalysis.findUniqueOrThrow({ where: { id: firstId }, include: { items: true } });
      expect(row).toMatchObject({ userId: student.userId, careerTitle: 'Data Scientist', percentage: 20, matchedCount: 1, totalCount: 5 });
      expect(row.items).toHaveLength(5);
      const profile = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: student.userId } });
      expect(profile).toMatchObject({ careerId: 'data-scientist', currentAnalysisId: firstId });

      const latest = await http().get('/api/skill-gap/latest').set(bearer(student)).expect(200);
      expect(latest.body.id).toBe(firstId);
      const me = await http().get('/api/profile').set(bearer(student)).expect(200);
      expect(me.body.careerId).toBe('data-scientist');
    });

    it('re-analysis keeps history: a skill change invalidates the current analysis; nothing is overwritten', async () => {
      await http().post('/api/profile/skills').set(bearer(student)).send({ name: 'Statistics', level: 3 }).expect(201);
      const latest = await http().get('/api/skill-gap/latest').set(bearer(student)).expect(200);
      expect(latest.body).toEqual({});
      expect((await prisma.skillGapAnalysis.findUniqueOrThrow({ where: { id: firstId } })).invalidatedAt).not.toBeNull();

      const second = await http().post('/api/skill-gap/analyze').set(bearer(student)).send({ careerId: 'data-scientist' }).expect(200);
      expect(second.body).toMatchObject({ percentage: 40, matchedCount: 2 });
      const third = await http().post('/api/skill-gap/analyze').set(bearer(student)).send({ careerId: 'data-scientist' }).expect(200);
      expect(third.body.percentage).toBe(40);
      // Same-career re-analysis without changes: the previous one stays valid history, just not current.
      const prev = await http().get(`/api/skill-gap/${second.body.id}`).set(bearer(student)).expect(200);
      expect(prev.body).toMatchObject({ current: false, invalidatedAt: null, percentage: 40 });

      const history = await http().get('/api/skill-gap/history').set(bearer(student)).query({ limit: 2 }).expect(200);
      expect(history.body.total).toBe(3);
      expect(history.body.items.map((a: { id: string }) => a.id)).toEqual([third.body.id, second.body.id]);
      const first = await http().get(`/api/skill-gap/${firstId}`).set(bearer(student)).expect(200);
      expect(first.body).toMatchObject({ percentage: 20, current: false });
      expect(first.body.invalidatedAt).not.toBeNull();
    });

    it('changing career replaces the active career and invalidates the previous analysis', async () => {
      const before = await http().get('/api/skill-gap/latest').set(bearer(student)).expect(200);
      const res = await http().post('/api/skill-gap/analyze').set(bearer(student)).send({ careerId: 'frontend' }).expect(200);
      expect(res.body.careerId).toBe('frontend');
      const old = await http().get(`/api/skill-gap/${before.body.id}`).set(bearer(student)).expect(200);
      expect(old.body.invalidatedAt).not.toBeNull();
      expect((await prisma.studentProfile.findUniqueOrThrow({ where: { userId: student.userId } })).careerId).toBe('frontend');
    });

    it('validates input and isolates students from each other', async () => {
      const unknown = await http().post('/api/skill-gap/analyze').set(bearer(student)).send({ careerId: 'astronaut' }).expect(422);
      expect(unknown.body.detail[0].loc).toEqual(['body', 'careerId']);
      await http().post('/api/skill-gap/analyze').set(bearer(student)).send({}).expect(422);
      await http().get(`/api/skill-gap/${firstId}`).set(bearer(other)).expect(404);
      await http().get('/api/skill-gap/not-a-uuid').set(bearer(student)).expect(422);
      const otherHistory = await http().get('/api/skill-gap/history').set(bearer(other)).expect(200);
      expect(otherHistory.body.total).toBe(0);
      await http().get('/api/skill-gap/latest').expect(401);
    });

    it('a student with no skills gets a 0% analysis with every item missing', async () => {
      const res = await http().post('/api/skill-gap/analyze').set(bearer(other)).send({ careerId: 'frontend' }).expect(200);
      expect(res.body.percentage).toBe(0);
      expect(res.body.items.every((i: { status: string }) => i.status === 'missing')).toBe(true);
    });
  });
});
