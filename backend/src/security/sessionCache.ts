import type { Session, User } from "@prisma/client";

/**
 * In-memory cache for session lookups: avoids one database query per request.
 * Entries live 60 seconds. Anything that changes a session or its user (logout, profile
 * update, account deletion) must call invalidate*, so a revoked session never outlives
 * its cache entry by more than one request. Safe for this app because it runs as one process.
 */
export const SESSION_CACHE_TTL_MS = 60_000;
type Cached = { session: Session & { user: User }; storedAt: number };

const byTokenHash = new Map<string, Cached>();

export function getCachedSession(tokenHash: string, now = Date.now()) {
  const hit = byTokenHash.get(tokenHash);
  if (!hit) return null;
  if (now - hit.storedAt > SESSION_CACHE_TTL_MS) {
    byTokenHash.delete(tokenHash);
    return null;
  }
  return hit.session;
}

export function cacheSession(session: Session & { user: User }, now = Date.now()) {
  byTokenHash.set(session.tokenHash, { session, storedAt: now });
}

export function invalidateToken(tokenHash: string) {
  byTokenHash.delete(tokenHash);
}

/** Drops every cached session of a user (after a profile change, sign-up or deletion). */
export function invalidateUser(userId: string) {
  for (const [hash, entry] of byTokenHash) if (entry.session.userId === userId) byTokenHash.delete(hash);
}

/** Keeps the cached user object fresh after an update, so the next request sees the change. */
export function refreshCachedUser(user: User) {
  for (const entry of byTokenHash.values()) if (entry.session.userId === user.id) entry.session = { ...entry.session, user };
}

export function clearSessionCache() {
  byTokenHash.clear();
}
