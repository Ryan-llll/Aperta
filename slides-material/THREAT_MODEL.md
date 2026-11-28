# Threat Model

| Asset | Threat | Mitigation |
| :--- | :--- | :--- |
| Session tokens | XSS theft or DB leak | 32-byte random token in `httpOnly`, `SameSite=Lax` cookie; DB stores only `SHA-256(token)`. |
| State-changing endpoints | CSRF | `SameSite=Lax` cookie + `Origin` header verification (`verifyOrigin` middleware) on all non-GET requests. |
| Passwords | Brute force / DB dump | `argon2` hashing + `express-rate-limit` on `/api/auth/login`. |
| User lectures & cards | IDOR (User A reads User B) | Every Prisma query filters explicitly on `userId` from the authenticated session; verified by isolation tests. |
| Upload endpoint | Polyglot files / Zip bombs / DoS | 10 MB `multer` limit (memory only, never written to disk), extension + magic-byte check, 50 MB uncompressed XML cap, 15s parse timeout, rate limit. |
| LLM pipeline | Prompt injection in lecture text | Text wrapped in `<UNTRUSTED_DOCUMENT>` delimiters; model has zero tools/side effects; output is Zod-validated and grounding-checked. |
| Deduplication cache | Timing side-channel reveals prior upload | Known tradeoff: requester must already possess the exact file to match its SHA-256 hash; cached data is cloned into new user-scoped rows. |
