# SkillNexus Backend

REST API for SkillNexus, built with NestJS 12, TypeScript, PostgreSQL and Prisma 7.

**Status: Phase 3 complete (3.1–3.8).** Authentication and accounts, student profiles, skills and interests, the catalogue, skill-gap analysis with history, roadmaps with progress tracking, projects, teammate matching and the dashboard are implemented and covered by tests. The frontend is **not yet connected** (Phase 4), and AI roadmap generation with Google Gemini is **plugged in** (Phase 5). See [docs/PHASE3_COMPLETION_REPORT.md](../docs/PHASE3_COMPLETION_REPORT.md) and [docs/HANDOVER_ROADMAP.md](../docs/HANDOVER_ROADMAP.md).

## Requirements

- Node.js `^20.19 || ^22.12 || >=24` (developed on Node 24)
- PostgreSQL (local development uses port 5432)

## Setup

### 1. PostgreSQL

Install PostgreSQL (developed on 18), then create a dedicated role and database as the `postgres` administrator (for example in `psql -U postgres`). Choose your own password and keep it out of version control:

```sql
CREATE ROLE skillnexus_user LOGIN PASSWORD '<choose-a-password>';
CREATE DATABASE skillnexus OWNER skillnexus_user;
-- Only needed for `prisma migrate dev` (shadow database) and for creating the test database:
ALTER ROLE skillnexus_user CREATEDB;
```

### 2. Install and configure

```powershell
cd backend
npm ci                       # also runs `prisma generate` (postinstall)
Copy-Item .env.example .env  # then set DATABASE_URL and JWT_SECRET
```

- `DATABASE_URL` format: `postgresql://skillnexus_user:<password>@localhost:5432/skillnexus?schema=public`
- `JWT_SECRET`: at least 32 random characters (the generator command is in `.env.example`).

`.env` is git-ignored. Never put `DATABASE_URL`, `JWT_SECRET` or any other secret into the frontend's Vite variables.

### 3. Migrate and seed

```powershell
npm run db:migrate:deploy    # applies prisma/migrations (one migration: 20261219000000_init)
npm run db:seed              # 27 skills, 8 interests, 6 careers, 27 career-skill links
npm run db:migrate:status    # should report "Database schema is up to date!"
```

The seed is idempotent: it upserts the catalogue and never deletes. It creates **no** user accounts, so register through the API or the frontend. **Never run `prisma migrate reset` against a database that holds data you want to keep.**

### 4. Start and check

```powershell
npm run start:dev
# http://localhost:8000/api/health  -> {"status":"ok","database":"up",...}
# http://localhost:8000/api/docs    -> Swagger UI
```

## Run

| Command | Purpose |
| --- | --- |
| `npm run start:dev` | Watch mode on http://localhost:8000/api |
| `npm run build` then `npm run start:prod` | Compiled build (`dist/`) |
| `npm run typecheck` | TypeScript check (src + tests) |
| `npm test` | All tests (unit + e2e). Integration suites run only when the test database is configured (below); otherwise they are skipped. |
| `npm run test:unit` / `npm run test:e2e` | Run one group |
| `npm run prisma:validate` / `npm run prisma:generate` | Validate the schema / regenerate the client |
| `npm run db:migrate:deploy` / `npm run db:migrate:status` | Apply pending migrations / show migration status |
| `npm run db:seed` | Build, then seed the catalogues (27 skills, 8 interests, 6 careers). Idempotent; never deletes. |

### Integration test database

Integration tests use a separate database, `skillnexus_test`, never the development database.

1. Create it once (the app role needs `CREATEDB`): `CREATE DATABASE skillnexus_test OWNER skillnexus_user;`
2. Put `TEST_DATABASE_URL=postgresql://…/skillnexus_test` in the git-ignored `backend/.env.test` (or the environment).
3. Migrate and seed it: run `prisma migrate deploy` and `npm run db:seed` with **both** `DIRECT_URL` and `DATABASE_URL` set to the test URL in the shell (an already-set variable wins over `.env`). Migrate and seed prefer `DIRECT_URL`, so overriding only `DATABASE_URL` would still target whatever `DIRECT_URL` in `.env` points at.

`test/utils/test-db.ts` refuses to connect, write or clean up unless both the URL and the live server report exactly `skillnexus_test`. Each suite only creates and removes users under its own `@<suite>.e2e.test` e-mail domain. Test files run serially (`maxWorkers: 1`).

## Endpoints

The full, typed contract is in Swagger (`/api/docs`). 🔒 = requires `Authorization: Bearer <token>`.

| Area | Routes |
| --- | --- |
| Health / docs | `GET /api/health`, `GET /api/docs`, `GET /api/docs/openapi.json` |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, 🔒`GET /api/auth/me`, 🔒`POST /api/auth/logout`, 🔒`POST /api/auth/deactivate`, `POST /api/auth/reactivate`, `POST /api/auth/password-reset/request`, `POST /api/auth/password-reset/confirm` |
| Profile 🔒 | `GET/PUT /api/profile`, `PUT /api/profile/interests`, `GET/PUT/POST /api/profile/skills`, `PATCH/DELETE /api/profile/skills/:skillId` |
| Catalogue | `GET /api/skills`, `GET /api/skills/:skillId`, `GET /api/interests`, `GET /api/careers`, `GET /api/careers/:careerId` |
| Skill gap 🔒 | `POST /api/skill-gap/analyze`, `GET /api/skill-gap/latest`, `GET /api/skill-gap/history`, `GET /api/skill-gap/:id` |
| Roadmaps 🔒 | `GET /api/roadmaps/latest`, `POST /api/roadmaps/generate`, `POST/GET /api/roadmaps`, `GET /api/roadmaps/archived`, `GET /api/roadmaps/:id`, `POST /api/roadmaps/:id/archive`, `GET/POST /api/roadmaps/:id/steps`, `PUT /api/roadmaps/:id/steps/order`, `PATCH /api/roadmaps/steps/:id`, `GET/POST /api/roadmaps/steps/:stepId/resources`, `PATCH/DELETE /api/roadmaps/resources/:id` |
| Projects 🔒 | `GET/POST /api/projects`, `GET /api/projects/recommended`, `GET /api/projects/:id`, `GET /api/projects/:id/skills` |
| Matching 🔒 | `GET /api/matches`, `GET /api/matches/projects`, `GET /api/matches/:userId` |
| Dashboard 🔒 | `GET /api/dashboard` |

### AI roadmap generation boundary

`POST /api/roadmaps/generate` calls the `ROADMAP_GENERATOR` provider (`src/roadmaps/roadmap-generator.ts`). When `GEMINI_API_KEY` and `GEMINI_MODEL` are set, the provider is the Gemini implementation in `src/roadmaps/ai/`; otherwise it returns a retryable 503 and generates nothing. The generator receives the current skill-gap analysis, builds a prompt from skill names and levels only (no personal data), asks Gemini for structured JSON, validates it, removes HTML, keeps only links from the allowed list in `src/roadmaps/ai/resources.ts`, and returns `{ steps[] }`. The backend validates it again and saves it with source `ai`.

Behaviour: one repair retry if the JSON is invalid; up to two retries when Gemini reports temporary overload (503); a 60 second timeout per call; a 503 with a safe message on any failure, with nothing saved; a 409 when every skill already meets the target. `GEMINI_FALLBACK_MODEL` is used only when the main model returns an error, not when it is slow. Generation can take up to 60 seconds. `POST /api/roadmaps` still accepts a validated payload directly.

### Password reset e-mails

Sent through `PASSWORD_RESET_MAILER` (`src/auth/password-reset.mailer.ts`). The default sends no e-mail and needs no credentials: outside production it logs the `<first CORS origin>/reset-password?token=…` link; in production it never logs the link or the token.

## Configuration

Variables are validated at startup, and the process refuses to start if any are invalid (see `src/config/env.validation.ts`).

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `NODE_ENV` | no | `development` | `development` \| `production` \| `test` |
| `PORT` | no | `8000` | |
| `DATABASE_URL` | **yes** | – | `postgresql://…`. The connection the running API uses. On Neon: the **pooled** endpoint (`-pooler` host) with the least-privilege app role |
| `DIRECT_URL` | no | falls back to `DATABASE_URL` | Used only by the Prisma CLI (`migrate`) and `npm run db:seed`, never by the API. On Neon: the **direct** endpoint (no `-pooler`) with the database owner role; migrations need it for their advisory lock. Leave blank locally. A blank value counts as unset |
| `TEST_DATABASE_URL` | for integration tests | – | In `backend/.env.test`; database name must be exactly `skillnexus_test` |
| `JWT_SECRET` | **yes** | – | ≥ 32 characters; signs access tokens (HS256, 24 h) |
| `CORS_ORIGINS` | in production | `http://localhost:5173` | Comma-separated exact origins; wildcards are rejected |
| `SWAGGER_ENABLED` | no | `true` (`false` in production) | |
| `GEMINI_API_KEY` | for AI roadmaps | – | Server-side only. Without it (or `GEMINI_MODEL`) `/api/roadmaps/generate` returns 503. Never commit it. |
| `GEMINI_MODEL` | for AI roadmaps | – | Exact model ID that is available to your key |
| `GEMINI_FALLBACK_MODEL` | no | – | Second model ID, tried when the first returns an error |

## Error contract

Every error response uses the FastAPI-style shape the frontend parses (`src/lib/api.ts`):

```json
{ "detail": "Project not found." }
{ "detail": [{ "loc": ["body", "email"], "msg": "Invalid email address" }] }
```

- Validation failures are **422** with one item per invalid field. Unknown body properties are stripped.
- Malformed JSON is **400** and an oversize body (> 100 kb by default) is **413**.
- Throw `ApiException` (`src/common/errors/api.exception.ts`) for application errors.
- Unexpected errors become a generic **500**. Stack traces and database details are logged on the server only.
- 429 and 5xx responses from framework or library exceptions are replaced with safe generic messages.
- Prisma errors are mapped as follows: P2002 → 409, P2025 → 404, connectivity → 503.

## Prisma 7 notes

- The schema is at `prisma/schema.prisma` (16 models; CHECK constraints are hand-written in the initial migration). The CLI configuration, including the database URL, is in `prisma.config.ts`.
- The client is generated to `src/generated/prisma` (git-ignored) with `moduleFormat = "cjs"`, because this app compiles to CommonJS.
- The runtime uses the `@prisma/adapter-pg` driver adapter (`src/prisma/prisma.service.ts`).
- Migration commands are used from the schema phase onwards:
  - `npx prisma migrate dev --name <name>` creates and applies a migration in development.
  - `npx prisma migrate deploy` applies pending migrations in production or CI.
  - `npx prisma generate` regenerates the client (`migrate dev` also triggers it). Run it after schema changes made without a migration.

## Known limitations

See [docs/PHASE3_COMPLETION_REPORT.md](../docs/PHASE3_COMPLETION_REPORT.md#known-limitations) for the full list. In short:

- `POST /api/roadmaps/generate` returns 503 if the Gemini key or model is not set, if Gemini stays overloaded after retries, or if the AI output is invalid. Nothing is saved in those cases.
- There is no e-mail provider; password-reset links are only logged, and only outside production.
- Logout is stateless, and there is no general rate limiting.
- By decision, projects cannot be edited or deleted and have no status field.
