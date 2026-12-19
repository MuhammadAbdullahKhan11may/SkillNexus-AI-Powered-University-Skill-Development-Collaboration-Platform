import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../src/prisma/prisma.service';
import { bearer, PASSWORD, registerStudent, type TestSession } from './utils/api';
import { createTestApp } from './utils/create-test-app';
import { connectTestDatabase, deleteTestUsers, describeDb } from './utils/test-db';

const DOMAIN = 'projects.e2e.test';
const TAG = 'PXT'; // unique marker so list assertions only see this suite's projects

const project = (title: string, skills: string[], category = 'Web Development') => ({
  title: `${TAG} ${title}`,
  description: `A collaborative ${title} project for students.`,
  category,
  skills,
});

describeDb('Phase 3.6 — projects (e2e, skillnexus_test)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let owner: TestSession;
  let viewer: TestSession;
  const http = () => request(app.getHttpServer());
  const ids: Record<string, string> = {};

  beforeAll(async () => {
    prisma = await connectTestDatabase();
    await deleteTestUsers(prisma, DOMAIN);
    app = await createTestApp({ prisma });
    owner = await registerStudent(app, `owner@${DOMAIN}`, 'Olivia Owner');
    viewer = await registerStudent(app, `viewer@${DOMAIN}`, 'Victor Viewer');
  });

  afterAll(async () => {
    await deleteTestUsers(prisma, DOMAIN);
    await app?.close();
  });

  it('creates a project owned by the caller with member count 1 (owner fields in the body are ignored)', async () => {
    const res = await http()
      .post('/api/projects')
      .set(bearer(owner))
      .send({ ...project('Campus App', ['React', 'Node.js']), ownerId: viewer.userId, owner: 'Someone Else', members: 9 })
      .expect(201);
    expect(res.body).toMatchObject({
      title: `${TAG} Campus App`,
      skills: ['React', 'Node.js'],
      owner: 'Olivia Owner',
      ownerId: owner.userId,
      ownerActive: true,
      members: 1,
      category: 'Web Development',
    });
    ids.campus = res.body.id;
    const row = await prisma.project.findUniqueOrThrow({ where: { id: ids.campus } });
    expect(row).toMatchObject({ ownerId: owner.userId, memberCount: 1 });
  });

  it('validates input against the frontend rules and the catalogue', async () => {
    const send = (body: object) => http().post('/api/projects').set(bearer(owner)).send(body);
    expect((await send({ ...project('X', ['React']), description: 'too short' }).expect(422)).body.detail[0].loc).toEqual(['body', 'description']);
    expect((await send({ ...project('X', []) }).expect(422)).body.detail[0].loc).toEqual(['body', 'skills']);
    expect((await send(project('X', ['Underwater Basketry'])).expect(422)).body.detail[0].loc).toEqual(['body', 'skills', 0]);
    expect((await send(project('X', ['React'], 'Astrology')).expect(422)).body.detail[0].loc).toEqual(['body', 'category']);
    await send({ ...project('X', ['React']), title: 'x'.repeat(101) }).expect(422);
    await http().post('/api/projects').send(project('X', ['React'])).expect(401);
  });

  it('lists newest first with search, skill and category filters, pagination and X-Total-Count', async () => {
    ids.ml = (await http().post('/api/projects').set(bearer(owner)).send(project('ML Study Group', ['Python', 'Machine Learning'], 'Data Science')).expect(201)).body.id;
    ids.alpha = (await http().post('/api/projects').set(bearer(viewer)).send(project('Alpha Portfolio', ['React', 'Figma'])).expect(201)).body.id;

    const all = await http().get('/api/projects').set(bearer(viewer)).query({ search: TAG }).expect(200);
    expect(Array.isArray(all.body)).toBe(true);
    expect(all.body.map((p: { id: string }) => p.id)).toEqual([ids.alpha, ids.ml, ids.campus]);
    expect(all.headers['x-total-count']).toBe('3');

    const page = await http().get('/api/projects').set(bearer(viewer)).query({ search: TAG, limit: 2, offset: 1 }).expect(200);
    expect(page.body.map((p: { id: string }) => p.id)).toEqual([ids.ml, ids.campus]);
    expect(page.headers['x-total-count']).toBe('3');

    const react = await http().get('/api/projects').set(bearer(viewer)).query({ search: TAG, skill: 'React' }).expect(200);
    expect(react.body.map((p: { id: string }) => p.id)).toEqual([ids.alpha, ids.campus]);
    const data = await http().get('/api/projects').set(bearer(viewer)).query({ search: TAG, category: 'Data Science' }).expect(200);
    expect(data.body.map((p: { id: string }) => p.id)).toEqual([ids.ml]);
    const mine = await http().get('/api/projects').set(bearer(viewer)).query({ search: TAG, mine: 'true' }).expect(200);
    expect(mine.body.map((p: { id: string }) => p.id)).toEqual([ids.alpha]);
    const byTitle = await http().get('/api/projects').set(bearer(viewer)).query({ search: TAG, sort: 'title' }).expect(200);
    expect(byTitle.body.map((p: { id: string }) => p.id)).toEqual([ids.alpha, ids.campus, ids.ml]);
    const text = await http().get('/api/projects').set(bearer(viewer)).query({ search: 'study group' }).expect(200);
    expect(text.body.map((p: { id: string }) => p.id)).toContain(ids.ml);

    await http().get('/api/projects').set(bearer(viewer)).query({ sort: 'random' }).expect(422);
    await http().get('/api/projects').set(bearer(viewer)).query({ limit: 0 }).expect(422);
    await http().get('/api/projects').expect(401);
  });

  it('returns project details and skills; unknown ids are 404, malformed ids 422', async () => {
    const res = await http().get(`/api/projects/${ids.ml}`).set(bearer(viewer)).expect(200);
    expect(res.body).toMatchObject({ id: ids.ml, ownerId: owner.userId, skills: ['Python', 'Machine Learning'] });
    const skills = await http().get(`/api/projects/${ids.ml}/skills`).set(bearer(viewer)).expect(200);
    expect(skills.body).toEqual([{ id: expect.any(Number), name: 'Python' }, { id: expect.any(Number), name: 'Machine Learning' }]);
    await http().get('/api/projects/00000000-0000-4000-8000-000000000000').set(bearer(viewer)).expect(404);
    await http().get('/api/projects/00000000-0000-4000-8000-000000000000/skills').set(bearer(viewer)).expect(404);
    await http().get('/api/projects/nope').set(bearer(viewer)).expect(422);
  });

  it('offers no edit, delete or skill-change routes (approved MVP scope)', async () => {
    await http().put(`/api/projects/${ids.campus}`).set(bearer(owner)).send({ title: 'changed' }).expect(404);
    await http().patch(`/api/projects/${ids.campus}`).set(bearer(owner)).send({ title: 'changed' }).expect(404);
    await http().delete(`/api/projects/${ids.campus}`).set(bearer(owner)).expect(404);
    await http().post(`/api/projects/${ids.campus}/skills`).set(bearer(owner)).send({ name: 'Docker' }).expect(404);
    const row = await prisma.project.findUniqueOrThrow({ where: { id: ids.campus } });
    expect(row.title).toBe(`${TAG} Campus App`);
  });

  it('recommends other students’ projects that need the caller’s skills', async () => {
    await http().put('/api/profile/skills').set(bearer(viewer)).send({ skills: [{ name: 'React', level: 3 }, { name: 'Node.js', level: 2 }] }).expect(200);
    const res = await http().get('/api/projects/recommended').set(bearer(viewer)).expect(200);
    const mine = res.body.filter((p: { title: string }) => p.title.startsWith(TAG));
    expect(mine.map((p: { id: string }) => p.id)).toEqual([ids.campus]); // own project and non-overlapping ML project excluded
    expect(mine[0]).toMatchObject({ matchingSkills: ['React', 'Node.js'], skillCoverage: 100 });

    const none = await registerStudent(app, `noskills@${DOMAIN}`);
    expect((await http().get('/api/projects/recommended').set(bearer(none)).expect(200)).body).toEqual([]);
    await http().get('/api/projects/recommended').set(bearer(viewer)).query({ limit: 51 }).expect(422);
  });

  it('keeps projects of deactivated owners visible with ownerActive=false; the owner can no longer act', async () => {
    await http().post('/api/auth/deactivate').set(bearer(owner)).send({ password: PASSWORD }).expect(204);
    const res = await http().get(`/api/projects/${ids.campus}`).set(bearer(viewer)).expect(200);
    expect(res.body).toMatchObject({ owner: 'Olivia Owner', ownerId: owner.userId, ownerActive: false });
    const list = await http().get('/api/projects').set(bearer(viewer)).query({ search: TAG }).expect(200);
    expect(list.body.find((p: { id: string }) => p.id === ids.ml).ownerActive).toBe(false);
    await http().post('/api/projects').set(bearer(owner)).send(project('Ghost', ['React'])).expect(401);

    const recommended = await http().get('/api/projects/recommended').set(bearer(viewer)).expect(200);
    expect(recommended.body.map((p: { id: string }) => p.id)).not.toContain(ids.campus);
  });
});
