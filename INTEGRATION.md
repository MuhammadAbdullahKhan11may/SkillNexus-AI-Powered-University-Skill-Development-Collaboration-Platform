# AI roadmap integration (Phase 5)

Copies into the repo at the same paths:
- backend/src/roadmaps/ai/            (new: Gemini generator, prompt, links, tests)
- backend/src/roadmaps/roadmaps.module.ts   (changed: registers the Gemini generator when a key is set)
- backend/.env.example                (changed: GEMINI_* placeholders)

Then, in backend/:
  npm install --save-exact @google/genai@3.12.0 zod@4.6.7
  (add to backend/.env)  GEMINI_API_KEY=...  GEMINI_MODEL=...  [GEMINI_FALLBACK_MODEL=...]
  npm test
  npm run start:dev

Behaviour: POST /api/roadmaps/generate now calls Gemini. No key = the old honest 503.
Check every link in backend/src/roadmaps/ai/resources.ts opens before the demo.
