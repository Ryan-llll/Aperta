# Architectural & Product Decisions

1. **Guest-First Real User Rows**: Guests are real `User` rows (`isGuest = true`) with httpOnly session cookies. Upgrading via `/api/auth/register` attaches `email` and `passwordHash` in-place, preserving all lectures, cards, and bandit posteriors.
2. **Same-Origin `/api` Rewrite (`vercel.json`)**: Modern browsers block third-party cookies across domains. Rewriting `/api/*` from Vercel to Render keeps cookies strictly first-party (`SameSite=Lax`, `httpOnly`, `Secure`).
3. **No Original File Storage**: Storing only `fileHash` (SHA-256) and extracted text chunks minimizes privacy exposure and storage cost while enabling deduplication caching.
4. **Online Adaptation Instead of Fine-Tuning**: With no proprietary training dataset and strict privacy requirements, adaptation happens at the scheduling layer (SM-2) and presentation layer (Thompson sampling Beta-Bernoulli bandit over 3 card layouts), which is explainable and zero-cost at inference time.
5. **Latin-Script Darija (Arabizi)**: Moroccan Darija has no single standardized Arabic-script orthography and lacks browser TTS voices. Using Latin-script Arabizi avoids font/encoding issues and matches how learners text and study Darija online.
6. **pg-boss with In-Process Fallback**: Production uses `pg-boss` on Neon's direct connection (`DIRECT_URL`) for durable background jobs; local dev without `ENABLE_PG_BOSS=1` falls back to `setImmediate` async execution.
