# SkillNexus handover roadmap: Phases 4–6

Written for the developer taking over after Phase 3. Phase 3 (the backend) is complete; see [PHASE3_COMPLETION_REPORT.md](PHASE3_COMPLETION_REPORT.md). **None of Phases 4, 5 or 6 has started.**

## Before you start

1. Set up PostgreSQL and the backend by following [backend/README.md](../backend/README.md): create the role and database, `npm ci`, `.env`, `npm run db:migrate:deploy`, `npm run db:seed`, `npm run start:dev`.
2. Check `http://localhost:8000/api/health` (expect `"database":"up"`) and `http://localhost:8000/api/docs`.
3. Optional: create `skillnexus_test` and `backend/.env.test` to run the integration tests (see the backend README).
4. Ground rules carried over from Phase 3:
   - Never run `prisma migrate reset` on a database with data you want to keep.
   - Never commit `.env` files.
   - Keep secrets, including the Gemini key, out of Vite variables.
   - Change the schema only through new migrations.

## Phase 4: Frontend and backend integration

**Goal:** the React/Vite app works fully against the NestJS API, with demo mode still available.

**Depends on:** Phase 3 (done). It does not depend on Phase 5; until then, roadmap generation shows the backend's 503 message.

**Work:**
- **Configuration:** set `VITE_DEMO_MODE=false` and `VITE_API_BASE_URL=http://localhost:8000/api`; add the frontend origin to `CORS_ORIGINS`.
- **Authentication:**
  - Register, login, `GET /auth/me` on load, logout.
  - Handle 401 and 403 (a deactivated account returns 403 with a "reactivate" message).
  - New screens: reactivation, password-reset request, and a `/reset-password?token=…` page that calls `POST /auth/password-reset/confirm`.
  - Account deactivation in settings.
- **Profile:** education, bio, avatar (PNG/JPEG ≤ 10 MB as a data URL), avatar colour, and a **discoverable** toggle (required for matching to show anyone). Skills via `PUT /profile/skills`, interests via `PUT /profile/interests`.
- **Catalogue:** load careers, skills and interests from `/careers`, `/skills`, `/interests` instead of fixtures.
- **Skill gap:** `POST /skill-gap/analyze`, `GET /skill-gap/latest`; optionally a history view (`/skill-gap/history`). Show when an analysis has been invalidated.
- **Roadmaps:**
  - `GET /roadmaps/latest`; step completion via `PATCH /roadmaps/steps/:id`.
  - Handle 503 from `POST /roadmaps/generate` gracefully.
  - Optional: an archived-roadmaps view.
- **Projects:**
  - List with search, skill and category filters and paging (`X-Total-Count` header); create; details.
  - Show when the owner is inactive (`ownerActive`).
  - Projects cannot be edited or deleted.
- **Matching:** `GET /matches` (score, shared skills and interests, explanation); `GET /matches/:userId`; `GET /matches/projects`.
- **Dashboard:** `GET /dashboard` (existing fields plus `overview`, `skillGap`, `roadmapProgress`, `ownedProjects`, `projectRecommendations`). Handle empty states.
- **Errors:** check that every `{detail}` shape (string, and field list with `loc`) appears correctly on forms.

**Deliverables:**
- Frontend services and types aligned with the API.
- The new screens listed above.
- Demo mode still working.
- Updated frontend tests.
- A short integration checklist confirming each route works end to end against a local backend.

## Phase 5: AI integration (Gemini teammate)

**Goal:** real AI-generated roadmaps, validated and persisted by the backend.

**Depends on:** Phase 3 (done). For it to be visible in the UI, the roadmap screens from Phase 4.

**Integration point:**
- The interface is `RoadmapGenerator` in `backend/src/roadmaps/roadmap-generator.ts`.
- Write an implementation and register it in `backend/src/roadmaps/roadmaps.module.ts` as the `ROADMAP_GENERATOR` provider, replacing `UnavailableRoadmapGenerator`.
- **Input** (`RoadmapGenerationContext`): `userId`, the current analysis (career, readiness, matched, below and missing items), the student's skills with levels, and their interests.
- **Output:** `{ careerId?, steps: [{ title, description?, duration?, resources?: [{ title, url }] }] }`, with 1–50 steps and up to 20 resources per step. URLs must be http(s).
- **Already handled by the backend:**
  - Output validation (invalid output → 503, nothing saved).
  - Errors and timeouts (any thrown error that isn't an `ApiException` → 503 "Roadmap generation failed").
  - Persistence with `source = ai`, archiving of the previous roadmap, and progress tracking.

**Work:**
- Gemini SDK and server-side key configuration (backend `.env` only, validated at startup).
- Prompt design and the generator implementation.
- Timeouts and retry policy.
- Tests with a fake Gemini client.
- Decide whether `POST /roadmaps` should still accept client-declared `source: "ai"` (known limitation 2).
- If the AI also produces skill-gap content, agree a payload and storage approach first. The current schema stores only the calculated analysis.

**Deliverables:**
- The generator provider and its configuration.
- Documented environment variables (with `.env.example` placeholders).
- Tests covering success, invalid output and an unavailable service.
- An updated backend README section.

## Phase 6: Testing and stabilization

**Goal:** a release-ready, verified system.

**Depends on:** Phases 4 and 5.

**Work:**
- **End-to-end testing:**
  - Frontend and backend integration tests, plus browser E2E covering the full journey (register → profile → skills → analysis → roadmap → project → matches → dashboard). `tests/browser-smoke.py` is a starting point.
  - Responsive and mobile testing on real browsers.
  - Accessibility checks.
- **Security review:**
  - Token storage (sessionStorage today) and expiry, logout and revocation.
  - Rate limiting for auth and reset endpoints.
  - CORS and HTTPS.
  - Dependency advisories (`npm audit`).
  - Secrets handling.
  - The e-mail provider for password reset.
- **Performance:** query plans for matching and project listing as data grows; the size of the dashboard payload.
- **Release:** bug fixing and regression runs of the full backend suite (`npm test`, 147 tests at handover); production configuration (`NODE_ENV=production`, Swagger off, `CORS_ORIGINS`) and deployment notes.

**Deliverables:**
- A test report.
- Security review findings and fixes.
- A resolved or accepted known-limitations list.
- A final validation sign-off.
