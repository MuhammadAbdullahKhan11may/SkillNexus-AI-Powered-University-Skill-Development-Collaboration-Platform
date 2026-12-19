# Phase 3 completion report: SkillNexus backend (3.1–3.8)

**Status: complete.** The final audit passed on 2026-12-19. Phase 4 (frontend integration) has **not** started.

This report covers the NestJS backend in [`backend/`](../backend). Setup instructions are in [backend/README.md](../backend/README.md). The full API contract is in Swagger at `/api/docs` when the server is running.

## 1. Scope delivered

| Phase | Scope | Main code |
| --- | --- | --- |
| 3.1 | NestJS app, `/api` prefix, port 8000, startup env validation, restrictive CORS, Swagger, health check, `{detail}` error contract, validation pipe (422) | `src/main.ts`, `src/app.setup.ts`, `src/config`, `src/common`, `src/health` |
| 3.2 | Prisma 7 schema (16 models, 4 enums), initial migration with 18 CHECK constraints, idempotent catalogue seed | `prisma/`, `src/database` |
| 3.3 | Register/login, JWT guard, `GET /auth/me`, stateless logout, deactivation, separate reactivation, password reset (hashed, 1 h, single use, 60 s cooldown), profile, interests, avatar upload (PNG/JPEG, 10 MB) | `src/auth`, `src/profile` |
| 3.4 | Catalogue (skills, interests, careers), student skill CRUD (levels 1–5), skill-gap analysis with stored history | `src/catalogue`, `src/skills`, `src/skill-gap` |
| 3.5 | Roadmaps: create from a validated payload, replace (the old one is archived as `superseded`, nothing deleted), steps, reorder, complete/reopen, resources, progress, archive; AI generator boundary | `src/roadmaps` |
| 3.6 | Projects: create, list/search/filter/paginate, details, skills, `ownerId`/`ownerActive`, recommendations | `src/projects` |
| 3.7 | Teammate matching (shared-skills formula), match details, project recommendations | `src/matching` |
| 3.8 | Dashboard aggregation, API consistency checks, full student-journey test | `src/dashboard`, `test/journey.e2e-spec.ts` |

## 2. Business rules (as implemented)

- **Readiness:** `round(matched ÷ required × 100)`. For each required skill, the student's level against the target gives one of three results: *matched* (current ≥ target), *below* (0 < current < target) or *missing* (no skill). Every analysis is stored and never overwritten.
- **Invalidation:** changing the career, or changing the skill set or levels, marks the current analysis invalidated and archives the active roadmap as `invalidated`. History is kept.
- **Roadmap replacement:** saving a new roadmap archives every earlier one as `superseded`, in one transaction with a row lock. Steps, resources and completion timestamps are kept.
- **Match score:** `round(shared skills ÷ the requesting student's skills × 100)`. Interests are shown but not scored, and proficiency is not scored. Results are sorted by score, then name; the default is 10 results, the maximum 50.
  - Excluded: yourself, deactivated accounts, students who are not discoverable, profiles without a name or education, and students with 0 shared skills.
- **Profile completion** (dashboard): 6 equal checks: name, education, bio, at least one skill, at least one interest, a selected career.
- **Ownership:** every private query is scoped to the token's user. Another user's resource returns 404, not 403.
- **Tokens:** HS256, issuer `skillnexus-api`, audience `skillnexus-web`, 24 h. Deactivation, reactivation and password reset revoke all earlier tokens.

## 3. Verification evidence (final audit)

| Check | Result |
| --- | --- |
| `npm run typecheck` | PASS |
| `npm run build` | PASS |
| `npx prisma validate` | PASS |
| `npm test` | **19 of 19 suites, 147 of 147 tests passed**, 0 failed, 0 skipped (about 3.5 min, serial) |
| Migration status (dev and test databases) | 1 migration applied, "Database schema is up to date!" |
| Schema drift (`prisma migrate diff`) | None, on both databases |
| Database objects | 16 models / 17 tables (including `_prisma_migrations`), 4 enums, 18 CHECK constraints |
| Seed | 27 skills, 8 interests, 6 careers, 27 career-skill links; re-running it changes nothing |
| Live run of the built API | `/api/health` → `{"status":"ok","database":"up"}`; Swagger shows 41 paths / 50 operations; every private route returns 401 without a token |
| Development database | No users or test data. Automated tests use only `skillnexus_test`, and a guard refuses any other database |

**Test suites:**
- Unit:
  - config validation
  - error response format
  - validation pipe
  - catalogue consistency
  - gap calculator
  - progress
  - match score
  - dashboard
  - test-database guard
- Integration (`test/*.e2e-spec.ts`):
  - app/health/Swagger
  - config failure
  - errors
  - Prisma connectivity
  - auth and profile
  - skills and gap
  - roadmaps
  - projects
  - matching
  - full journey

A bug found during Phase 3.7 was fixed and is covered by a test: match details returned the wrong student.

## 4. Dependencies added in Phase 3.3–3.8

All are pinned to exact versions in `backend/package.json`:
- `@nestjs/jwt` 12.0.5
- `bcrypt` 6.0.0
- `express` 5.3.0 (already installed indirectly through Nest; declared because the code imports its body parser)
- `@types/bcrypt` 6.0.0 (dev)

## 5. Decisions approved during Phase 3

1. Projects cannot be edited or deleted, and their skills can't be changed after creation (Phase 2 scope).
2. Projects have no status field, so filtering by status is unsupported.
3. Matching uses the shared-skills-only formula above.
4. Password-reset links point to the frontend route `/reset-password?token=…`. They are logged only outside production.
5. Integration tests use a separate `skillnexus_test` database.

## Known limitations

| # | Limitation | Next step |
| --- | --- | --- |
| 1 | `POST /api/roadmaps/generate` returns **503** until an AI generator is registered as the `ROADMAP_GENERATOR` provider | Phase 5 |
| 2 | `POST /api/roadmaps` trusts the `source` field (`demo`/`ai`) the client declares | Phase 5: decide whether only `generate` may create `ai` roadmaps |
| 3 | No e-mail provider. Reset links are only logged, and only outside production | Choose a provider; implement `PasswordResetMailer` |
| 4 | Logout is stateless; a token stays valid for up to 24 h unless revoked by deactivation or password reset | Phase 6 security review |
| 5 | No general rate limiting (only the 60 s cooldown on reset requests) | Phase 6 |
| 6 | `discoverable` defaults to `false`, so matching is empty until students opt in. The frontend has no toggle yet | Phase 4 |
| 7 | The frontend has no `/reset-password` page or deactivate/reactivate screens, and doesn't use the history endpoints | Phase 4 |
| 8 | Roadmap metadata can't be edited (the career title is a historical snapshot); manual archive uses reason `invalidated` | Accepted |
| 9 | Project recommendations consider at most the 500 newest projects | Revisit if data grows |
| 10 | `GET …/latest` returns an empty 200 body when there is nothing; the frontend's parser reads that as `null` | Confirm in Phase 4 |
| 11 | `npm audit` reports advisories in indirect dependencies; none have been addressed | Phase 6 |
| 12 | The frontend's live mode has never been run against this backend | Phase 4 |

## Outstanding work

Phase 3 leaves no unfinished work in its approved scope. Phases 4–6 are described in [HANDOVER_ROADMAP.md](HANDOVER_ROADMAP.md).
