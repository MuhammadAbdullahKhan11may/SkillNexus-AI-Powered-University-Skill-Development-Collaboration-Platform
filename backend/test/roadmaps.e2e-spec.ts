import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../src/prisma/prisma.service';
import { ROADMAP_GENERATOR, UnavailableRoadmapGenerator, type RoadmapGenerationContext } from '../src/roadmaps/roadmap-generator';
import { bearer, registerStudent, type TestSession } from './utils/api';
import { createTestApp } from './utils/create-test-app';
import { connectTestDatabase, deleteTestUsers, describeDb } from './utils/test-db';

const DOMAIN = 'roadmap.e2e.test';

const payload = (titles = ['Learn Python', 'Master SQL', 'Study ML']) => ({
  source: 'demo',
  steps: titles.map((title, i) => ({
    title,
    description: `Step ${i + 1} description`,
    duration: `${i + 1} weeks`,
    resources: [
      { title: `${title} docs`, url: `https://example.com/${i}/docs` },
      { title: `${title} course`, url: `https://example.com/${i}/course` },
    ],
  })),
});

describe('UnavailableRoadmapGenerator (default AI boundary)', () => {
  it('rejects with a retryable 503 and produces no content', async () => {
    await expect(new UnavailableRoadmapGenerator().generate()).rejects.toMatchObject({ status: 503 });
  });
});

describeDb('Phase 3.5 — roadmaps, steps, resources and progress (e2e, skillnexus_test)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let student: TestSession;
  let other: TestSession;
  let mode: 'ok' | 'throw' | 'invalid' = 'ok';
  const contexts: RoadmapGenerationContext[] = [];
  const http = () => request(app.getHttpServer());

  const fakeGenerator = {
    generate: async (context: RoadmapGenerationContext) => {
      contexts.push(context);
      if (mode === 'throw') throw new Error('upstream timeout');
      if (mode === 'invalid') return { steps: [] };
      return { careerId: context.analysis.careerId, steps: payload(['AI step one', 'AI step two']).steps };
    },
  };

  beforeAll(async () => {
    prisma = await connectTestDatabase();
    await deleteTestUsers(prisma, DOMAIN);
    app = await createTestApp({ prisma, overrides: [{ provide: ROADMAP_GENERATOR, useValue: fakeGenerator }] });
    student = await registerStudent(app, `student@${DOMAIN}`);
    other = await registerStudent(app, `other@${DOMAIN}`);
  });

  afterAll(async () => {
    await deleteTestUsers(prisma, DOMAIN);
    await app?.close();
  });

  const activeCount = (userId: string) => prisma.roadmap.count({ where: { userId, archivedAt: null } });
  let first: { id: string; steps: Array<{ id: string; resources: Array<{ id: string }> }> };

  it('requires a current analysis before a roadmap can be created or generated', async () => {
    await http().post('/api/roadmaps').set(bearer(student)).send(payload()).expect(409);
    await http().post('/api/roadmaps/generate').set(bearer(student)).expect(409);
    const latest = await http().get('/api/roadmaps/latest').set(bearer(student)).expect(200);
    expect(latest.body).toEqual({});
    await http().get('/api/roadmaps/latest').expect(401);
  });

  it('persists a validated payload as the active roadmap with ordered steps and resources', async () => {
    await http().put('/api/profile/skills').set(bearer(student)).send({ skills: [{ name: 'Python', level: 4 }] }).expect(200);
    await http().post('/api/skill-gap/analyze').set(bearer(student)).send({ careerId: 'data-scientist' }).expect(200);

    const res = await http().post('/api/roadmaps').set(bearer(student)).send(payload()).expect(201);
    expect(res.body).toMatchObject({
      careerTitle: 'Data Scientist',
      careerId: 'data-scientist',
      source: 'demo',
      active: true,
      archivedAt: null,
      progress: { totalSteps: 3, completedSteps: 0, remainingSteps: 3, percentage: 0, status: 'not_started' },
    });
    expect(res.body.steps.map((s: { title: string; position: number }) => [s.position, s.title])).toEqual([[0, 'Learn Python'], [1, 'Master SQL'], [2, 'Study ML']]);
    expect(res.body.steps[0].resources.map((r: { title: string }) => r.title)).toEqual(['Learn Python docs', 'Learn Python course']);
    first = res.body;

    expect(await prisma.roadmapStep.count({ where: { roadmapId: first.id } })).toBe(3);
    expect(await prisma.roadmapResource.count({ where: { step: { roadmapId: first.id } } })).toBe(6);
    expect((await prisma.studentProfile.findUniqueOrThrow({ where: { userId: student.userId } })).activeRoadmapId).toBe(first.id);
    const latest = await http().get('/api/roadmaps/latest').set(bearer(student)).expect(200);
    expect(latest.body.id).toBe(first.id);
  });

  it('validates required fields, resource URLs, source and career association', async () => {
    await http().post('/api/roadmaps').set(bearer(student)).send({ ...payload(), steps: [] }).expect(422);
    const bad = payload();
    bad.steps[0].resources[0].url = 'javascript:alert(1)';
    const res = await http().post('/api/roadmaps').set(bearer(student)).send(bad).expect(422);
    expect(res.body.detail[0].loc).toEqual(['body', 'steps', 0, 'resources', 0, 'url']);
    await http().post('/api/roadmaps').set(bearer(student)).send({ ...payload(), source: 'manual' }).expect(422);
    await http().post('/api/roadmaps').set(bearer(student)).send({ ...payload(), steps: [{ title: '', description: 'x', duration: '1w', resources: [] }] }).expect(422);
    const career = await http().post('/api/roadmaps').set(bearer(student)).send({ ...payload(), careerId: 'frontend' }).expect(422);
    expect(career.body.detail[0].loc).toEqual(['body', 'careerId']);
    await http().post('/api/roadmaps').set(bearer(student)).send({ ...payload(), analysisId: '00000000-0000-4000-8000-000000000000' }).expect(409);
    expect(await activeCount(student.userId)).toBe(1);
  });

  it('marks steps complete and reopens them with consistent timestamps and progress', async () => {
    const stepId = first.steps[0].id;
    const done = await http().patch(`/api/roadmaps/steps/${stepId}`).set(bearer(student)).send({ completed: true }).expect(200);
    const step = done.body.steps.find((s: { id: string }) => s.id === stepId);
    expect(step.completed).toBe(true);
    expect(step.completedAt).not.toBeNull();
    expect(done.body.progress).toEqual({ totalSteps: 3, completedSteps: 1, remainingSteps: 2, percentage: 33, status: 'in_progress' });

    const again = await http().patch(`/api/roadmaps/steps/${stepId}`).set(bearer(student)).send({ completed: true }).expect(200);
    expect(again.body.steps[0].completedAt).toBe(step.completedAt);

    const reopened = await http().patch(`/api/roadmaps/steps/${stepId}`).set(bearer(student)).send({ completed: false }).expect(200);
    expect(reopened.body.steps[0]).toMatchObject({ completed: false, completedAt: null });
    const row = await prisma.roadmapStep.findUniqueOrThrow({ where: { id: stepId } });
    expect(row).toMatchObject({ completed: false, completedAt: null });

    const edited = await http().patch(`/api/roadmaps/steps/${stepId}`).set(bearer(student)).send({ title: 'Learn Python well', completed: true }).expect(200);
    expect(edited.body.steps[0]).toMatchObject({ title: 'Learn Python well', completed: true });
    await http().patch(`/api/roadmaps/steps/${stepId}`).set(bearer(student)).send({ completed: 'yes' }).expect(422);
    await http().patch(`/api/roadmaps/steps/${stepId}`).set(bearer(other)).send({ completed: false }).expect(404);
    await http().patch('/api/roadmaps/steps/not-a-uuid').set(bearer(student)).send({ completed: true }).expect(422);
  });

  it('adds steps, returns them ordered and reorders them', async () => {
    const added = await http()
      .post(`/api/roadmaps/${first.id}/steps`)
      .set(bearer(student))
      .send({ title: 'Build a portfolio', description: 'Ship two projects', duration: '3 weeks', resources: [] })
      .expect(201);
    expect(added.body.steps).toHaveLength(4);
    expect(added.body.steps[3]).toMatchObject({ position: 3, title: 'Build a portfolio' });

    const ids: string[] = added.body.steps.map((s: { id: string }) => s.id);
    const reversed = [...ids].reverse();
    const res = await http().put(`/api/roadmaps/${first.id}/steps/order`).set(bearer(student)).send({ stepIds: reversed }).expect(200);
    expect(res.body.steps.map((s: { id: string }) => s.id)).toEqual(reversed);
    expect(res.body.steps.map((s: { position: number }) => s.position)).toEqual([0, 1, 2, 3]);
    const steps = await http().get(`/api/roadmaps/${first.id}/steps`).set(bearer(student)).expect(200);
    expect(steps.body.map((s: { id: string }) => s.id)).toEqual(reversed);

    await http().put(`/api/roadmaps/${first.id}/steps/order`).set(bearer(student)).send({ stepIds: reversed.slice(1) }).expect(422);
    await http().put(`/api/roadmaps/${first.id}/steps/order`).set(bearer(student)).send({ stepIds: [ids[0], ids[0], ids[1], ids[2]] }).expect(422);
    await http().put(`/api/roadmaps/${first.id}/steps/order`).set(bearer(other)).send({ stepIds: reversed }).expect(404);
  });

  it('manages resources with ownership checks', async () => {
    const stepId = first.steps[1].id;
    const list = await http().get(`/api/roadmaps/steps/${stepId}/resources`).set(bearer(student)).expect(200);
    expect(list.body).toHaveLength(2);

    const added = await http().post(`/api/roadmaps/steps/${stepId}/resources`).set(bearer(student)).send({ title: 'SQLBolt', url: 'https://sqlbolt.com' }).expect(201);
    const step = added.body.steps.find((s: { id: string }) => s.id === stepId);
    expect(step.resources.map((r: { title: string }) => r.title)).toEqual(['Master SQL docs', 'Master SQL course', 'SQLBolt']);
    const newId = step.resources[2].id;

    const updated = await http().patch(`/api/roadmaps/resources/${newId}`).set(bearer(student)).send({ title: 'SQLBolt lessons' }).expect(200);
    expect(updated.body.steps.find((s: { id: string }) => s.id === stepId).resources[2]).toMatchObject({ title: 'SQLBolt lessons', url: 'https://sqlbolt.com' });
    await http().patch(`/api/roadmaps/resources/${newId}`).set(bearer(student)).send({ url: 'ftp://x' }).expect(422);
    await http().post(`/api/roadmaps/steps/${stepId}/resources`).set(bearer(student)).send({ title: 'x', url: 'not a url' }).expect(422);

    await http().patch(`/api/roadmaps/resources/${newId}`).set(bearer(other)).send({ title: 'hijack' }).expect(404);
    await http().delete(`/api/roadmaps/resources/${newId}`).set(bearer(other)).expect(404);
    await http().get(`/api/roadmaps/steps/${stepId}/resources`).set(bearer(other)).expect(404);
    await http().delete(`/api/roadmaps/resources/${newId}`).set(bearer(student)).expect(204);
    await http().delete(`/api/roadmaps/resources/${newId}`).set(bearer(student)).expect(404);
  });

  it('replacement archives the previous active roadmap as superseded with its history intact', async () => {
    const second = await http().post('/api/roadmaps').set(bearer(student)).send(payload(['New step'])).expect(201);
    expect(second.body.active).toBe(true);

    const old = await http().get(`/api/roadmaps/${first.id}`).set(bearer(student)).expect(200);
    expect(old.body).toMatchObject({ active: false, archiveReason: 'superseded', progress: { totalSteps: 4, completedSteps: 1 } });
    expect(old.body.archivedAt).not.toBeNull();
    expect(old.body.steps.find((s: { title: string }) => s.title === 'Learn Python well')).toMatchObject({ completed: true });
    expect(await activeCount(student.userId)).toBe(1);
    expect((await prisma.studentProfile.findUniqueOrThrow({ where: { userId: student.userId } })).activeRoadmapId).toBe(second.body.id);

    // Archived roadmaps are read-only.
    await http().patch(`/api/roadmaps/steps/${old.body.steps[0].id}`).set(bearer(student)).send({ completed: false }).expect(409);
    await http().post(`/api/roadmaps/${first.id}/steps`).set(bearer(student)).send({ title: 'x', description: 'x', duration: '1w', resources: [] }).expect(409);
    await http().post(`/api/roadmaps/steps/${old.body.steps[0].id}/resources`).set(bearer(student)).send({ title: 'x', url: 'https://x.dev' }).expect(409);

    const all = await http().get('/api/roadmaps').set(bearer(student)).query({ limit: 1 }).expect(200);
    expect(all.body).toMatchObject({ total: 2, limit: 1 });
    expect(all.body.items[0].id).toBe(second.body.id);
    const active = await http().get('/api/roadmaps').set(bearer(student)).query({ status: 'active' }).expect(200);
    expect(active.body.items.map((r: { id: string }) => r.id)).toEqual([second.body.id]);
    const archived = await http().get('/api/roadmaps/archived').set(bearer(student)).expect(200);
    expect(archived.body.items.map((r: { id: string }) => r.id)).toEqual([first.id]);
  });

  it('archives the active roadmap on request and refuses to archive twice', async () => {
    const latest = await http().get('/api/roadmaps/latest').set(bearer(student)).expect(200);
    const res = await http().post(`/api/roadmaps/${latest.body.id}/archive`).set(bearer(student)).expect(200);
    expect(res.body).toMatchObject({ active: false, archiveReason: 'invalidated' });
    await http().post(`/api/roadmaps/${latest.body.id}/archive`).set(bearer(student)).expect(409);
    expect((await http().get('/api/roadmaps/latest').set(bearer(student)).expect(200)).body).toEqual({});
    expect(await activeCount(student.userId)).toBe(0);
  });

  it('generate: persists valid AI output as source "ai"; failures return 503 and save nothing', async () => {
    mode = 'ok';
    const ok = await http().post('/api/roadmaps/generate').set(bearer(student)).expect(201);
    expect(ok.body).toMatchObject({ source: 'ai', active: true, careerId: 'data-scientist' });
    expect(ok.body.steps.map((s: { title: string }) => s.title)).toEqual(['AI step one', 'AI step two']);
    expect(contexts.at(-1)).toMatchObject({ userId: student.userId, analysis: { careerId: 'data-scientist' }, skills: [{ name: 'Python', level: 4 }] });

    const before = await prisma.roadmap.count({ where: { userId: student.userId } });
    mode = 'throw';
    const failed = await http().post('/api/roadmaps/generate').set(bearer(student)).expect(503);
    expect(failed.body.detail).toMatch(/try again/i);
    mode = 'invalid';
    await http().post('/api/roadmaps/generate').set(bearer(student)).expect(503);
    expect(await prisma.roadmap.count({ where: { userId: student.userId } })).toBe(before);
    expect((await http().get('/api/roadmaps/latest').set(bearer(student)).expect(200)).body.id).toBe(ok.body.id);
    mode = 'ok';
  });

  it('a skill change invalidates the active roadmap (archived as invalidated) and the analysis', async () => {
    const active = await http().get('/api/roadmaps/latest').set(bearer(student)).expect(200);
    await http().post('/api/profile/skills').set(bearer(student)).send({ name: 'SQL', level: 3 }).expect(201);
    const old = await http().get(`/api/roadmaps/${active.body.id}`).set(bearer(student)).expect(200);
    expect(old.body).toMatchObject({ active: false, archiveReason: 'invalidated' });
    expect((await http().get('/api/roadmaps/latest').set(bearer(student)).expect(200)).body).toEqual({});
    await http().post('/api/roadmaps').set(bearer(student)).send(payload()).expect(409);
    expect(await prisma.roadmap.count({ where: { userId: student.userId } })).toBe(3); // first, second, AI — none deleted
  });

  it('isolates students from each other', async () => {
    await http().get(`/api/roadmaps/${first.id}`).set(bearer(other)).expect(404);
    await http().post(`/api/roadmaps/${first.id}/archive`).set(bearer(other)).expect(404);
    const list = await http().get('/api/roadmaps').set(bearer(other)).expect(200);
    expect(list.body.total).toBe(0);
    await http().get(`/api/roadmaps/${first.id}`).expect(401);
  });
});
