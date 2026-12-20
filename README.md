# SkillNexus
**AI-Powered University Skill Development & Collaboration Platform**

A responsive, student-focused React + Vite + TypeScript frontend based on the University SkillHub MVP and the supplied frontend implementation guide. It uses an original visual design informed by the reference's light dashboard, navy navigation, violet accents, progress cards, and clean hierarchy. On small screens it becomes an app-style interface with a bottom navigation bar and a slide-out menu.

## Project status

| Phase | Scope | Status |
| --- | --- | --- |
| 1–2 | Requirements analysis, database design | Done |
| 3 | NestJS backend: auth, profiles, skills, skill-gap analysis, roadmaps, projects, matching, dashboard | **Done** ([completion report](docs/PHASE3_COMPLETION_REPORT.md)) |
| 4 | Connect this frontend to the backend | API wiring available; end-to-end verification pending |
| 5 | Gemini AI roadmap generation | **Implemented and tested locally** |
| 6 | Integration/E2E testing, security review, stabilization | In progress |

The [handover roadmap](docs/HANDOVER_ROADMAP.md) describes the remaining integration work. The frontend supports standalone demo mode and live API mode. The Gemini backend integration has been tested locally; full frontend-to-backend verification and hosted deployment remain pending.

## Architecture

```
React 19 + Vite SPA  ──HTTP/JSON, Bearer JWT──▶  NestJS API (/api, port 8000)  ──Prisma 7 + adapter-pg──▶  PostgreSQL
(repo root)                                      (backend/)                                                (skillnexus)
                                                        │
                                                        └─ ROADMAP_GENERATOR provider ─▶ Google Gemini API (configured server-side)
```

- **Frontend** (repo root): React 19, TypeScript, React Router and custom CSS. `src/services/` holds one API module per feature, plus a demo adapter that works without a backend.
- **Backend** (`backend/`): NestJS, PostgreSQL, Prisma 7, JWT (HS256) and bcrypt, with Swagger at `/api/docs`. It owns all scoring, validation, ownership checks and persistence. Setup is in [backend/README.md](backend/README.md).
- **AI**: the browser never calls Gemini. The NestJS `ROADMAP_GENERATOR` provider uses Google Gemini when configured, validates generated roadmaps and persists them through the backend.

## Getting started on Windows (VS Code / PowerShell)

1. Clone the repository and open it in VS Code. To run the backend as well, follow [backend/README.md](backend/README.md).
2. Install Node.js 22 LTS or a compatible newer version.
3. Run:

```powershell
npm ci
Copy-Item .env.example .env
npm run dev
```

4. Open http://localhost:5173 in your browser. Click **Explore demo** or **Sign in**.
5. For a new simulated student profile, click **Get started**. Enter sample data only.

**Sample credentials:** `student@skillnexus.demo` / `Demo1234`.

Demo mode creates a temporary session and stores demo profile/project/roadmap state locally in the browser, never stores passwords, and does not contact a backend. The Explore Demo action resets the sample profile. A simulated signup creates an interactive profile but not a reusable authenticated account. To reset demo data, clear this site's storage or enter the sample demo again. Real authentication must come from the API.

### Static build
`npm run build` produces `dist/` (not committed): a static SPA. Deploy it to any static host that rewrites non-file routes to `index.html`. Opening it through `file://` is not supported.

## Mobile / app interface
- At smartphone widths, the sidebar becomes a slide-out drawer and main destinations appear in a bottom navigation bar.
- Forms, cards, grids and progress displays adapt to available space.
- Resize a desktop browser or use DevTools device emulation (e.g. 390×844).
- For another device on the same network, run `npm run dev -- --host 0.0.0.0`, then open the computer's LAN IP with port 5173. Allow the local firewall only if necessary; don't expose Vite to the public internet.
- The manifest and original PNG app icons are included for app-style home-screen presentation on compatible browsers. No native APK/IPA, offline service worker, or native push notification support is included.

## Route map

| Route | Access | Function |
| --- | --- | --- |
| / | Public | Product landing, demo, Get Started and Sign In |
| /signup | Public | Validated student registration |
| /login | Public | Login with shared session |
| /dashboard | Protected | Skill count, selected goal, gap result, roadmap and projects |
| /profile | Protected | Edit education/bio, add/remove skills, proficiency, interests |
| /careers | Protected | Career catalogue, filter by category, select and analyze |
| /skill-gap | Protected | Readiness and matched/below-target/missing skills |
| /roadmap | Protected | Generate through analysis, display saved plan/resources, track steps |
| /projects | Protected | Browse, search and filter by required skill |
| /projects/new | Protected | Validate and create a project |
| /projects/:id | Protected | Project detail and owner/team information |
| /matches | Protected | Teammate suggestions, match scores and explanations |

No administrator or employee dashboard, advanced project management, messaging, email notification, custom model training or real-time collaboration is included. Invitations are intentionally omitted from the MVP, as allowed by the requirements.

## Connect the actual backend
Edit `.env`:

```dotenv
VITE_DEMO_MODE=false
VITE_API_BASE_URL=http://localhost:8000/api
```

Restart Vite after changing configuration. In live mode, all business requests use `src/lib/api.ts` (central base URL, bearer token, 401 handling and API field errors). Auth state is shared through `src/app/auth.tsx`. The app stores the access token in sessionStorage for the supplied bearer-token design; for production, consider a server-backed secure HttpOnly-cookie session or a short-lived token with appropriate refresh and CSRF protections according to your backend architecture. Do not place the Gemini API key or any secret in Vite environment variables.

The NestJS backend in `backend/` implements every route below with these shapes, and its errors use the `{detail}` format that `src/lib/api.ts` parses. It also offers more routes (history, account deactivation and reactivation, password reset, catalogue, recommendations): see Swagger at `/api/docs` and [backend/README.md](backend/README.md#endpoints). The frontend supports these live API routes; end-to-end verification of the complete live flow is pending.

| Method | API path | Request body / response |
| --- | --- | --- |
| POST | /auth/register | {name,email,password} → Session |
| POST | /auth/login | {email,password} → Session |
| GET | /profile | Profile |
| PUT | /profile | {name,education,bio} → Profile |
| PUT | /profile/skills | {skills: Skill[]} → Profile |
| PUT | /profile/interests | {interests: string[]} → Profile |
| GET | /dashboard | Dashboard |
| GET | /careers | Career[] |
| GET | /skill-gap/latest | GapResult or null |
| POST | /skill-gap/analyze | {careerId} → GapResult (also stores selected career) |
| GET | /roadmaps/latest | Roadmap or null |
| POST | /roadmaps/generate | Empty body → Roadmap |
| PATCH | /roadmaps/steps/:id | {completed} → Roadmap |
| GET | /projects | Project[] |
| GET | /projects/:id | Project |
| POST | /projects | {title,description,category,skills} → Project |
| GET | /matches | Match[] |

Response types are in `src/types/index.ts`; proficiency levels are integers 1–5.

The browser does **not** call Gemini. The backend calculates authoritative readiness and matching scores, and validates and persists roadmaps. AI generation (`POST /roadmaps/generate`) is enabled when the backend has a valid Gemini key and model; unavailable or failed generation returns HTTP 503. The demo adapter uses sample fixtures and an illustrative gap computation solely for the standalone demo; all sample roadmap and match data are labelled. In production the backend should invalidate outdated analysis/roadmaps when skills or target career change, validate every input and ownership, enforce user-specific data isolation, and allow only authorized origins in CORS. The frontend route guard is a UX feature, not backend access control.

### Structure
```
SkillNexus/
  public/              App icons & manifest
  src/
    app/               Shared auth context
    components/        Layout, cards, UI primitives
    pages/             All required pages
    lib/               HTTP client & query lifecycle hook
    services/          Feature-specific API modules and demo adapter
    types/             TypeScript contracts
    main.tsx           React entry point and routes
    styles.css         Desktop/tablet/mobile design
  tests/               Mock-service & API tests; browser smoke script
  backend/             NestJS + Prisma API (see backend/README.md)
  docs/                Phase 3 completion report, handover roadmap
  package.json
  package-lock.json
  .env.example
  vite.config.ts
```

## Verify locally

```powershell
npm run typecheck
npm test
npm run build
npm run preview
```

The static typecheck, Vite production build, mock-service tests, and API client tests were executed successfully during development. A full interactive browser test was attempted, but the execution environment did not contain a working Chromium binary; the responsive UI has not been visually verified in a real browser in that environment.

Optional automated browser smoke test (run the dev server first, then in a separate terminal):

```powershell
py -m pip install playwright
py -m playwright install chromium
py tests/browser-smoke.py
```

The script attempts the complete demo workflow, screenshots desktop and mobile dashboards, checks route protection, simulated registration, and mobile overflow. It has not been run successfully in the authoring environment.

### Manual acceptance checklist
- [ ] Landing links route correctly; login and signup display required-field validation.
- [ ] Demo dashboard renders at desktop and phone viewport widths.
- [ ] Add/remove a skill, change level, select an interest and save.
- [ ] Select a career; view matched, missing and below-target skill counts.
- [ ] Generate a sample roadmap; mark a step as complete; reload and check persistence.
- [ ] Filter existing projects; create a project and open its detail.
- [ ] Search suggested teammates.
- [ ] Sign out and attempt to access /dashboard. Verify redirect to /login.
- [ ] In live mode, connect backend; verify authentication, API schema alignment, server-authoritative scores, loading/error states and invalid-token behavior.

## AI-powered roadmap generation

The Gemini implementation is in `backend/src/roadmaps/ai/`. It builds a personalized learning plan from a student's career and skill-gap analysis, returns structured steps with learning durations and resources, validates the JSON with Zod, strips HTML, and filters resource URLs against an approved list. The backend validates the output again and saves it in PostgreSQL.

### Backend setup

Follow [backend/README.md](backend/README.md) for PostgreSQL, migrations, seeding and authentication. From the repository root, install the backend dependencies:

```powershell
cd backend
npm ci
```

Add these settings to the existing `backend/.env` (do not overwrite database or JWT settings):

```dotenv
GEMINI_API_KEY=your_private_key
GEMINI_MODEL=your_available_model_id
# Optional: GEMINI_FALLBACK_MODEL=your_alternate_model_id
```

Use an exact model ID accessible to your key. Keep the Gemini key and all other secrets on the server, out of `VITE_` variables and Git. The module uses `@google/genai` and `zod`, already listed in the backend dependencies.

### API workflow and reliability

1. Authenticate and obtain a bearer access token.
2. `POST /api/skill-gap/analyze` with a selected `careerId`.
3. `POST /api/roadmaps/generate` with no request body.
4. `GET /api/roadmaps/latest` to retrieve the saved roadmap.

The generator allows 60 seconds per provider call, retries temporary overload up to twice, and makes one repair attempt if the JSON is invalid. Total request duration may exceed 60 seconds if there are retries. The optional fallback model is used on provider overload; it does not remove the timeout. If AI generation fails, show a retry state rather than presenting demo content as live AI.

### Verification

The local backend build and tests passed after the timeout change: 101 tests passed, 0 failed, and 58 skipped. A live `POST /api/roadmaps/generate` request returned HTTP 201 with a Data Scientist roadmap. The additional realistic-skills test, explicit saved-response `source` check and full live frontend flow remain to be verified. No production deployment is claimed.

For implementation notes, see [INTEGRATION.md](INTEGRATION.md) and [backend/README.md](backend/README.md).

## Production build / deploy

Run `npm run build` and deploy `dist/`. Configure SPA rewrites for the router (a Vercel rewrite file is included). Set the Vite environment variables before building. Use HTTPS, backend authorization, proper session handling, and server-side Gemini credentials. The responsive interface is web-first, not a native mobile binary.
