import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../src/prisma/prisma.service';
import { bearer, PASSWORD, registerStudent } from './utils/api';
import { createTestApp } from './utils/create-test-app';
import { connectTestDatabase, deleteTestUsers, describeDb } from './utils/test-db';

const DOMAIN = 'journey.e2e.test';

/** Routes that are intentionally public (everything else must require a bearer token). */
const PUBLIC_ROUTES = new Set([
  'GET /api/health',
  'POST /api/auth/register',
  'POST /api/auth/login',
  'POST /api/auth/reactivate',
  'POST /api/auth/password-reset/request',
  'POST /api/auth/password-reset/confirm',
  'GET /api/skills',
  'GET /api/skills/{skillId}',
  'GET /api/interests',
  'GET /api/careers',
  'GET /api/careers/{careerId}',
]);

describeDb('Phase 3.8 — dashboard, API consistency and the complete student journey (e2e, skillnexus_test)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    prisma = await connectTestDatabase();
    await deleteTestUsers(prisma, DOMAIN);
    app = await createTestApp({ prisma });
  });

  afterAll(async () => {
    await deleteTestUsers(prisma, DOMAIN);
    await app?.close();
  });

  describe('API consistency', () => {
    let doc: { paths: Record<string, Record<string, { security?: unknown[] }>>; components?: unknown };

    beforeAll(async () => {
      await http().get('/api/docs').expect(200);
      doc = (await http().get('/api/docs/openapi.json').expect(200)).body;
    });

    it('serves health under /api and Swagger at /api/docs', async () => {
      const health = await http().get('/api/health').expect(200);
      expect(health.body).toMatchObject({ status: 'ok', database: 'up' });
      expect(Object.keys(doc.paths).every((p) => p.startsWith('/api/'))).toBe(true);
    });

    it('requires a bearer token on every non-public operation and documents it', async () => {
      const operations = Object.entries(doc.paths).flatMap(([path, methods]) =>
        Object.entries(methods).map(([method, op]) => ({ path, method: method.toUpperCase(), secured: (op.security ?? []).length > 0 })),
      );
      expect(operations.length).toBeGreaterThanOrEqual(45);
      for (const { path, method, secured } of operations) {
        const key = `${method} ${path}`;
        expect({ key, secured }).toEqual({ key, secured: !PUBLIC_ROUTES.has(key) });
        if (!secured) continue;
        const url = path
          .replace(/\{(id|userId|stepId)\}/g, '00000000-0000-4000-8000-000000000000')
          .replace('{skillId}', '1');
        const res = await (http() as unknown as Record<string, (u: string) => request.Test>)[method.toLowerCase()](url).send({});
        expect({ key, status: res.status }).toEqual({ key, status: 401 });
        expect(res.body).toHaveProperty('detail');
      }
    });

    it('never exposes secret fields in any documented schema', () => {
      expect(JSON.stringify(doc.components ?? {})).not.toMatch(/passwordHash|password_hash|tokenHash|token_hash|tokensValidAfter|deactivatedAt/);
    });
  });

  it('dashboard empty state for a brand-new student', async () => {
    const s = await registerStudent(app, `new@${DOMAIN}`, 'Nadia New');
    const res = await http().get('/api/dashboard').set(bearer(s)).expect(200);
    expect(res.body).toMatchObject({
      profile: { id: s.userId, name: 'Nadia New' },
      gap: null,
      roadmap: null,
      matches: [],
      overview: {
        profileCompletion: { percentage: 17, missing: ['education', 'bio', 'skills', 'interests', 'career'] },
        skillsCount: 0,
        interestsCount: 0,
        activeCareer: null,
        readiness: null,
      },
      skillGap: null,
      roadmapProgress: null,
      ownedProjects: { count: 0, recent: [] },
      projectRecommendations: [],
    });
    expect(Array.isArray(res.body.projects)).toBe(true);
    await http().get('/api/dashboard').expect(401);
  });

  it('complete journey: register → login → profile → skills & interests → analysis → roadmap → progress → project → matches → dashboard', async () => {
    // 1–2. Register, then log in with the same credentials.
    await http().post('/api/auth/register').send({ name: 'Sara Ahmed', email: `sara@${DOMAIN}`, password: PASSWORD }).expect(201);
    const login = await http().post('/api/auth/login').send({ email: `SARA@${DOMAIN}`, password: PASSWORD }).expect(200);
    const token = login.body.access_token as string;
    const auth = bearer(token);
    const userId = login.body.user.id as string;

    // 3. Complete the profile.
    await http().put('/api/profile').set(auth).send({ education: 'BS Data Science · Semester 6', bio: 'Loves data.', avatarColor: 'teal', discoverable: true }).expect(200);

    // 4. Skills and interests.
    await http().put('/api/profile/skills').set(auth).send({ skills: [{ name: 'Python', level: 4 }, { name: 'SQL', level: 2 }, { name: 'Statistics', level: 3 }] }).expect(200);
    await http().put('/api/profile/interests').set(auth).send({ interests: ['Data Science', 'Artificial Intelligence'] }).expect(200);

    // 5. Skill-gap analysis.
    const gap = await http().post('/api/skill-gap/analyze').set(auth).send({ careerId: 'data-scientist' }).expect(200);
    expect(gap.body).toMatchObject({ percentage: 40, matchedCount: 2, totalCount: 5 });

    // 6. Persist a roadmap payload (the same boundary the AI integration uses).
    const roadmap = await http()
      .post('/api/roadmaps')
      .set(auth)
      .send({
        source: 'ai',
        careerId: 'data-scientist',
        steps: [
          { title: 'Strengthen SQL', description: 'Joins, window functions, indexing.', duration: '2 weeks', resources: [{ title: 'PostgreSQL tutorial', url: 'https://www.postgresql.org/docs/current/tutorial.html' }] },
          { title: 'Machine Learning basics', description: 'Supervised learning fundamentals.', duration: '4 weeks', resources: [] },
          { title: 'Data Visualization', description: 'Communicate insights clearly.', duration: '2 weeks', resources: [] },
        ],
      })
      .expect(201);

    // 7. Update roadmap progress.
    const progress = await http().patch(`/api/roadmaps/steps/${roadmap.body.steps[0].id}`).set(auth).send({ completed: true }).expect(200);
    expect(progress.body.progress).toMatchObject({ completedSteps: 1, totalSteps: 3, percentage: 33 });

    // 8. Create a project.
    const project = await http()
      .post('/api/projects')
      .set(auth)
      .send({ title: 'Campus Data Dashboard', description: 'Visualise university statistics for students.', category: 'Data Science', skills: ['Python', 'Data Visualization'] })
      .expect(201);

    // 9. Find matches (a discoverable teammate with overlapping skills).
    const mate = await registerStudent(app, `mate@${DOMAIN}`, 'Mo Mate');
    await http().put('/api/profile').set(bearer(mate)).send({ education: 'BS CS', discoverable: true }).expect(200);
    await http().put('/api/profile/skills').set(bearer(mate)).send({ skills: [{ name: 'Python', level: 2 }, { name: 'SQL', level: 5 }, { name: 'Docker', level: 3 }] }).expect(200);
    await http().put('/api/profile/interests').set(bearer(mate)).send({ interests: ['Data Science'] }).expect(200);
    const matches = await http().get('/api/matches').set(auth).expect(200);
    const mateMatch = matches.body.find((m: { id: string }) => m.id === mate.userId);
    expect(mateMatch).toMatchObject({ name: 'Mo Mate', initials: 'MM', score: 67, sharedSkills: ['Python', 'SQL'], sharedInterests: ['Data Science'] });

    // 10. Dashboard brings it all together.
    const dash = await http().get('/api/dashboard').set(auth).expect(200);
    expect(dash.body.profile).toMatchObject({ id: userId, education: 'BS Data Science · Semester 6', careerId: 'data-scientist', avatarColor: 'teal' });
    expect(dash.body.gap).toMatchObject({ id: gap.body.id, percentage: 40, current: true });
    expect(dash.body.roadmap).toMatchObject({ id: roadmap.body.id, source: 'ai', active: true });
    expect(dash.body.projects[0].id).toBe(project.body.id);
    expect(dash.body.matches[0]).toMatchObject({ id: mate.userId, score: 67 });
    expect(dash.body.overview).toEqual({
      profileCompletion: { percentage: 100, missing: [] },
      skillsCount: 3,
      interestsCount: 2,
      activeCareer: { id: 'data-scientist', title: 'Data Scientist' },
      readiness: 40,
    });
    expect(dash.body.skillGap.needsImprovement.map((i: { name: string }) => i.name)).toEqual(['SQL']);
    expect(dash.body.skillGap.missing.map((i: { name: string }) => i.name)).toEqual(['Machine Learning', 'Data Visualization']);
    expect(dash.body.roadmapProgress).toMatchObject({
      roadmapId: roadmap.body.id,
      progress: { totalSteps: 3, completedSteps: 1, remainingSteps: 2, percentage: 33, status: 'in_progress' },
      recentlyCompleted: [{ id: roadmap.body.steps[0].id, title: 'Strengthen SQL' }],
    });
    expect(dash.body.ownedProjects).toMatchObject({ count: 1, recent: [{ id: project.body.id, ownerActive: true }] });
    expect(JSON.stringify(dash.body)).not.toMatch(/passwordHash|tokenHash|mate@/);

    // The teammate sees the journey student's project as a collaboration opportunity.
    const opportunities = await http().get('/api/matches/projects').set(bearer(mate)).expect(200);
    expect(opportunities.body.find((p: { id: string }) => p.id === project.body.id)).toMatchObject({ matchingSkills: ['Python'] });

    // Persistence: exactly one current analysis and one active roadmap.
    const profile = await prisma.studentProfile.findUniqueOrThrow({ where: { userId } });
    expect(profile).toMatchObject({ currentAnalysisId: gap.body.id, activeRoadmapId: roadmap.body.id, careerId: 'data-scientist' });
    expect(await prisma.roadmap.count({ where: { userId, archivedAt: null } })).toBe(1);
  });
});
