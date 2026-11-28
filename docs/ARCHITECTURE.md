# Architecture

## Overview
Claro is split into two TypeScript applications sharing a single Zod contract (`backend/src/schemas.ts` synced to `frontend/src/schemas.ts` via `scripts/sync-schemas.mjs` and enforced in CI):

1. **Frontend (`frontend/`)**: React 19, Vite 6, Tailwind v4, React Router. Supports `VITE_MOCK=1` against `fixtures/sample-digest.json` for offline demos and parallel UI development.
2. **Backend (`backend/`)**: Express 4, Prisma ORM (PostgreSQL / Neon), Zod validation, Argon2 password hashing, Pino structured logging, and `@google/genai` behind a replaceable `DigestGenerator` interface.

## Ingestion & Grounding Pipeline
1. **Upload Guard (`pipeline/upload.ts`)**: `multer` memory storage (10 MB cap), extension check (`.pdf`, `.docx`, `.pptx`), and magic-byte verification (`%PDF-` or `PK` zip header). Original files are never written to disk or object storage.
2. **Chunking (`pipeline/parse.ts`)**:
   - PPTX: `jszip` extracts `ppt/slides/slide*.xml` in order with a 50 MB uncompressed zip-bomb guard.
   - DOCX: `mammoth` converts to HTML and splits on heading tags (`h1`–`h3`).
   - PDF: `pdf-parse` extracts per-page text via custom `pagerender`.
3. **Map/Reduce Generation (`pipeline/digest.ts`)**: Batches chunks under a 12,000-character budget, wraps document text in `<UNTRUSTED_DOCUMENT>` delimiters, enforces JSON output + Zod validation (with 1 repair retry), and falls back across `GEMINI_MODEL_PRIMARY` -> `GEMINI_MODEL_FALLBACK` with exponential backoff + jitter on 429/5xx. Never returns fake fallback data.
4. **Grounding Verification (`pipeline/ground.ts`)**: Normalizes text (lowercase, NFD accent-stripping, punctuation removal) and verifies every glossary term appears in at least one cited `sourceIdx`. Ungrounded terms are dropped, and `groundingPct` is recorded before dropping.
