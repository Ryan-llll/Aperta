# Claro v2 — Inclusive Adaptive Study Workspace

Claro turns dense documents (PDF, DOCX, PPTX) into accessible, personalized study workspaces with **Language Bridge** (including verified English, French, and Latin-script Moroccan Darija / Arabizi), **Adaptive Flashcards** (SM-2 spaced repetition + Thompson sampling format bandit), and **Read & Listen** (Lexend typography, spacing controls, keyboard reading ruler, and sentence-highlighted speech synthesis).

## Architecture

```text
Browser (React + TS + Tailwind v4)
   │  same-origin /api (Vercel rewrite -> Render, first-party cookies)
   ▼
Express API (TypeScript, Helmet, Zod, Argon2, Pino)
   ├─ Auth & Sessions (guest-first, SHA-256 cookie tokens, Origin CSRF check)
   ├─ POST /api/lectures  ──► Cache check (fileHash, promptVersion, langKey)
   │                             └─ Miss: enqueue job -> 202 + SSE /events
   └─ Adaptive Engine     ──► SM-2 scheduler + Thompson Sampling Beta-Bernoulli
   │
   ▼
PostgreSQL (Neon) ◄──── Worker (pg-boss / async fallback)
                            └─ Parse (per slide/page/heading)
                            └─ Map/Reduce DigestGenerator (Gemini)
                            └─ Zod validate + 1 repair retry
                            └─ Lexical Grounding Check (drops ungrounded terms)
```

## Quick Start

### 1. Frontend (Mock Mode — Zero Backend Required)
```bash
cd frontend
cp .env.example .env   # VITE_MOCK=1
npm install
npm run dev
```

### 2. Backend
```bash
cd backend
cp .env.example .env   # Fill DATABASE_URL, DIRECT_URL, GEMINI_API_KEY
npm install
npx prisma generate
npx prisma db push
npm run dev
```

### 3. Tests & Schema Sync
```bash
node scripts/sync-schemas.mjs --check
cd backend && npm test && npm run typecheck
cd ../frontend && npm run typecheck && npm run build
```

## Documentation
- [Architecture](docs/ARCHITECTURE.md)
- [Design Decisions](docs/DECISIONS.md)
- [Threat Model](docs/THREAT_MODEL.md)
- [Evaluation Report](docs/EVAL.md)
