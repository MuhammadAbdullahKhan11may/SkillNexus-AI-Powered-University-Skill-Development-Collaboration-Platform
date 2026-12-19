import { JwtService } from '@nestjs/jwt';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { PASSWORD_RESET_MAILER } from '../src/auth/password-reset.mailer';
import { JWT_AUDIENCE, JWT_ISSUER } from '../src/auth/token.service';
import type { PrismaService } from '../src/prisma/prisma.service';
import { bearer, JPEG_DATA_URL, PASSWORD, PNG_DATA_URL, registerStudent } from './utils/api';
import { createTestApp } from './utils/create-test-app';
import { connectTestDatabase, deleteTestUsers, describeDb } from './utils/test-db';

const DOMAIN = 'auth.e2e.test';
const email = (local: string) => `${local}@${DOMAIN}`;

describeDb('Phase 3.3 — authentication, account lifecycle and profiles (e2e, skillnexus_test)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  const sent: Array<{ email: string; url: string }> = [];
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    prisma = await connectTestDatabase();
    await deleteTestUsers(prisma, DOMAIN);
    app = await createTestApp({
      prisma,
      overrides: [
        {
          provide: PASSWORD_RESET_MAILER,
          useValue: { sendPasswordReset: async (to: string, url: string) => void sent.push({ email: to, url }) },
        },
      ],
    });
  });

  afterAll(async () => {
    await deleteTestUsers(prisma, DOMAIN);
    await app?.close();
  });

  describe('registration', () => {
    it('creates the account and profile, normalizes the email and never returns secrets', async () => {
      const res = await http()
        .post('/api/auth/register')
        .send({ name: '  Ayesha Khan ', email: '  Ayesha@AUTH.e2e.test ', password: PASSWORD })
        .expect(201);
      expect(res.body).toMatchObject({
        token_type: 'bearer',
        user: { name: 'Ayesha Khan', email: email('ayesha'), education: '', bio: '', skills: [], interests: [], careerId: null, avatarColor: 'purple', discoverable: false },
      });
      expect(typeof res.body.access_token).toBe('string');
      expect(JSON.stringify(res.body)).not.toMatch(/password|hash/i);

      const user = await prisma.user.findUniqueOrThrow({ where: { email: email('ayesha') }, include: { profile: true } });
      expect(user.passwordHash).toMatch(/^\$2b\$12\$/);
      expect(user.passwordHash).not.toContain(PASSWORD);
      expect(user.profile?.name).toBe('Ayesha Khan');
    });

    it('rejects duplicate emails case-insensitively with 409 on the email field', async () => {
      const res = await http().post('/api/auth/register').send({ name: 'Dup', email: 'AYESHA@auth.e2e.test', password: PASSWORD }).expect(409);
      expect(res.body.detail).toEqual([{ loc: ['body', 'email'], msg: 'An account with this email already exists.' }]);
    });

    it('validates input with FastAPI-style 422 errors', async () => {
      const res = await http().post('/api/auth/register').send({ name: '', email: 'not-an-email', password: 'short' }).expect(422);
      const fields = res.body.detail.map((d: { loc: string[] }) => d.loc.join('.'));
      expect(fields).toEqual(expect.arrayContaining(['body.name', 'body.email', 'body.password']));
      expect(res.body.detail).toContainEqual({ loc: ['body', 'email'], msg: 'Invalid email address' });
      expect(res.body.detail).toContainEqual({ loc: ['body', 'password'], msg: 'Password must be at least 8 characters.' });
    });

    it('rejects passwords longer than 72 bytes (bcrypt limit)', async () => {
      await http().post('/api/auth/register').send({ name: 'Long', email: email('long'), password: 'é'.repeat(37) }).expect(422);
    });
  });

  describe('login and JWT validation', () => {
    it('signs in with the correct password (email case-insensitive)', async () => {
      const res = await http().post('/api/auth/login').send({ email: 'Ayesha@auth.e2e.test', password: PASSWORD }).expect(200);
      expect(res.body.user.email).toBe(email('ayesha'));
      await http().get('/api/auth/me').set(bearer(res.body.access_token)).expect(200);
    });

    it('returns the same 401 for a wrong password and an unknown email', async () => {
      const wrong = await http().post('/api/auth/login').send({ email: email('ayesha'), password: 'Wrong-Password-1' }).expect(401);
      const unknown = await http().post('/api/auth/login').send({ email: email('nobody'), password: PASSWORD }).expect(401);
      expect(wrong.body).toEqual({ detail: 'Incorrect email or password.' });
      expect(unknown.body).toEqual(wrong.body);
    });

    it('protects private routes against missing, malformed, tampered and foreign-signed tokens', async () => {
      const { token, userId } = await registerStudent(app, email('jwt'));
      await http().get('/api/auth/me').expect(401);
      await http().get('/api/profile').set('Authorization', `Basic ${token}`).expect(401);
      await http().get('/api/profile').set(bearer('not.a.jwt')).expect(401);
      const [h, p, s] = token.split('.');
      await http().get('/api/profile').set(bearer(`${h}.${p}.${s.slice(0, -2)}xx`)).expect(401);
      const foreign = new JwtService({ secret: 'some-other-secret-that-is-at-least-32-chars' }).sign(
        { sub: userId, ims: Date.now() },
        { issuer: JWT_ISSUER, audience: JWT_AUDIENCE, expiresIn: '1h' },
      );
      await http().get('/api/profile').set(bearer(foreign)).expect(401);
      const me = await http().get('/api/auth/me').set(bearer(token)).expect(200);
      expect(me.body.id).toBe(userId);
    });

    it('logout is stateless: 204 with a valid token, 401 without', async () => {
      const s = await registerStudent(app, email('logout'));
      await http().post('/api/auth/logout').set(bearer(s)).expect(204);
      await http().post('/api/auth/logout').expect(401);
    });
  });

  describe('profiles', () => {
    it('updates the caller’s own profile and returns it; another user sees only their own', async () => {
      const a = await registerStudent(app, email('owner-a'), 'Owner A');
      const b = await registerStudent(app, email('owner-b'), 'Owner B');
      const res = await http()
        .put('/api/profile')
        .set(bearer(a))
        .send({ name: 'Owner A2', education: 'BS CS · Semester 5', bio: 'Hi', avatar: PNG_DATA_URL, avatarColor: 'teal', discoverable: true, email: 'hijack@x.test', id: b.userId })
        .expect(200);
      expect(res.body).toMatchObject({ id: a.userId, email: email('owner-a'), name: 'Owner A2', education: 'BS CS · Semester 5', bio: 'Hi', avatar: PNG_DATA_URL, avatarColor: 'teal', discoverable: true });
      const other = await http().get('/api/profile').set(bearer(b)).expect(200);
      expect(other.body).toMatchObject({ id: b.userId, name: 'Owner B', bio: '' });

      const jpeg = await http().put('/api/profile').set(bearer(a)).send({ avatar: JPEG_DATA_URL }).expect(200);
      expect(jpeg.body.avatar).toBe(JPEG_DATA_URL);
      const removed = await http().put('/api/profile').set(bearer(a)).send({ avatar: '' }).expect(200);
      expect(removed.body.avatar).toBeUndefined();
      expect(removed.body.name).toBe('Owner A2');
    });

    it('validates avatar type, signature and size, and profile field limits', async () => {
      const s = await registerStudent(app, email('avatar'));
      const gif = await http().put('/api/profile').set(bearer(s)).send({ avatar: 'data:image/gif;base64,R0lGODlh' }).expect(422);
      expect(gif.body.detail[0].loc).toEqual(['body', 'avatar']);
      await http().put('/api/profile').set(bearer(s)).send({ avatar: `data:image/png;base64,${Buffer.from('not a png').toString('base64')}` }).expect(422);
      await http().put('/api/profile').set(bearer(s)).send({ name: '   ' }).expect(422);
      await http().put('/api/profile').set(bearer(s)).send({ bio: 'x'.repeat(501), avatarColor: 'red' }).expect(422);

      const big = Buffer.alloc(10 * 1024 * 1024 + 1);
      big.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      const tooLarge = await http().put('/api/profile').set(bearer(s)).send({ avatar: `data:image/png;base64,${big.toString('base64')}` }).expect(413);
      expect(tooLarge.body.detail[0]).toEqual({ loc: ['body', 'avatar'], msg: 'Avatar image must be 10 MB or smaller.' });
    });

    it('replaces interests in order and rejects unknown or duplicate names', async () => {
      const s = await registerStudent(app, email('interests'));
      const ok = await http().put('/api/profile/interests').set(bearer(s)).send({ interests: ['Data Science', 'Web Development'] }).expect(200);
      expect(ok.body.interests).toEqual(['Data Science', 'Web Development']);
      const bad = await http().put('/api/profile/interests').set(bearer(s)).send({ interests: ['Data Science', 'Astrology', 'Data Science'] }).expect(422);
      expect(bad.body.detail).toEqual([
        { loc: ['body', 'interests', 1], msg: 'Unknown interest: Astrology' },
        { loc: ['body', 'interests', 2], msg: 'Duplicate interest: Data Science' },
      ]);
      const cleared = await http().put('/api/profile/interests').set(bearer(s)).send({ interests: [] }).expect(200);
      expect(cleared.body.interests).toEqual([]);
    });
  });

  describe('deactivation and separate reactivation', () => {
    it('deactivates reversibly, blocks login and tokens, and reactivates only via /auth/reactivate', async () => {
      const s = await registerStudent(app, email('lifecycle'));
      await http().put('/api/profile/interests').set(bearer(s)).send({ interests: ['Cybersecurity'] }).expect(200);

      await http().post('/api/auth/deactivate').set(bearer(s)).send({ password: 'Wrong-Password-1' }).expect(403);
      await http().post('/api/auth/deactivate').set(bearer(s)).send({ password: PASSWORD }).expect(204);

      await http().get('/api/profile').set(bearer(s)).expect(401);
      const login = await http().post('/api/auth/login').send({ email: s.email, password: PASSWORD }).expect(403);
      expect(login.body.detail).toMatch(/deactivated/);
      expect((await prisma.user.findUniqueOrThrow({ where: { id: s.userId } })).deactivatedAt).not.toBeNull();

      await http().post('/api/auth/reactivate').send({ email: s.email, password: 'Wrong-Password-1' }).expect(401);
      const re = await http().post('/api/auth/reactivate').send({ email: s.email, password: PASSWORD }).expect(200);
      expect(re.body.user).toMatchObject({ id: s.userId, interests: ['Cybersecurity'] });
      await http().get('/api/profile').set(bearer(re.body.access_token)).expect(200);
      await http().get('/api/profile').set(bearer(s)).expect(401);

      await http().post('/api/auth/reactivate').send({ email: s.email, password: PASSWORD }).expect(409);
      await http().post('/api/auth/login').send({ email: s.email, password: PASSWORD }).expect(200);
    });
  });

  describe('password reset', () => {
    const tokenFrom = (url: string) => new URL(url).searchParams.get('token') as string;

    it('answers identically for unknown emails and sends nothing', async () => {
      sent.length = 0;
      const res = await http().post('/api/auth/password-reset/request').send({ email: email('ghost') }).expect(202);
      expect(res.body.message).toMatch(/If an account exists/);
      expect(sent).toHaveLength(0);
    });

    it('stores only a hash, is single-use, revokes old sessions and changes the password', async () => {
      const s = await registerStudent(app, email('reset'));
      sent.length = 0;
      await http().post('/api/auth/password-reset/request').send({ email: 'RESET@auth.e2e.test' }).expect(202);
      await http().post('/api/auth/password-reset/request').send({ email: s.email }).expect(202);
      expect(sent).toHaveLength(1); // cooldown: one e-mail per minute
      expect(sent[0].url).toMatch(/^http:\/\/localhost:5173\/reset-password\?token=/);
      const token = tokenFrom(sent[0].url);

      const stored = await prisma.passwordResetToken.findMany({ where: { userId: s.userId } });
      expect(stored).toHaveLength(1);
      expect(stored[0].tokenHash).toMatch(/^[0-9a-f]{64}$/);
      expect(stored[0].tokenHash).not.toBe(token);
      expect(stored[0].expiresAt.getTime() - stored[0].createdAt.getTime()).toBe(60 * 60 * 1000);

      await http().post('/api/auth/password-reset/confirm').send({ token, password: 'short' }).expect(422);
      await http().post('/api/auth/password-reset/confirm').send({ token, password: 'New-Password-77' }).expect(200);

      await http().get('/api/profile').set(bearer(s)).expect(401);
      await http().post('/api/auth/login').send({ email: s.email, password: PASSWORD }).expect(401);
      await http().post('/api/auth/login').send({ email: s.email, password: 'New-Password-77' }).expect(200);

      const reuse = await http().post('/api/auth/password-reset/confirm').send({ token, password: 'Another-Pass-88' }).expect(400);
      expect(reuse.body.detail).toEqual([{ loc: ['body', 'token'], msg: 'This reset link is invalid or has expired.' }]);
    });

    it('rejects expired tokens, unknown tokens and tokens superseded by a newer request', async () => {
      const s = await registerStudent(app, email('expired'));
      sent.length = 0;
      await http().post('/api/auth/password-reset/request').send({ email: s.email }).expect(202);
      const first = tokenFrom(sent[0].url);

      // Age the first token past the cooldown so a second request is issued; the first must be revoked.
      const twoMinutesAgo = new Date(Date.now() - 2 * 60 * 1000);
      await prisma.passwordResetToken.updateMany({ where: { userId: s.userId }, data: { createdAt: twoMinutesAgo } });
      await http().post('/api/auth/password-reset/request').send({ email: s.email }).expect(202);
      const second = tokenFrom(sent[1].url);
      await http().post('/api/auth/password-reset/confirm').send({ token: first, password: 'New-Password-77' }).expect(400);

      // Expire the second token (keeping expires_at > created_at for the CHECK constraint).
      await prisma.passwordResetToken.updateMany({
        where: { userId: s.userId, usedAt: null },
        data: { createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000), expiresAt: new Date(Date.now() - 60 * 60 * 1000) },
      });
      await http().post('/api/auth/password-reset/confirm').send({ token: second, password: 'New-Password-77' }).expect(400);
      await http().post('/api/auth/password-reset/confirm').send({ token: 'made-up-token', password: 'New-Password-77' }).expect(400);
      await http().post('/api/auth/login').send({ email: s.email, password: PASSWORD }).expect(200);
    });
  });
});
