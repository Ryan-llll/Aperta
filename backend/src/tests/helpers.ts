// Shared helpers for the database integration tests.
import { prisma } from "../data/db.js";
import { clearSessionCache } from "../security/sessionCache.js";

export const hasTestDatabase = Boolean(process.env.TEST_DATABASE_URL);

/** Empties every table (children first is not needed: TRUNCATE ... CASCADE handles it). */
export async function resetDatabase() {
  clearSessionCache();
  await prisma.$executeRawUnsafe(
    'TRUNCATE "ReviewLog", "Mastery", "BanditArm", "Card", "Link", "Concept", "Chunk", "Lecture", "Session", "User" CASCADE'
  );
}

/** Reads the session token out of a Set-Cookie header. */
export function sessionCookie(setCookie: string | string[] | undefined): string {
  const header = Array.isArray(setCookie) ? setCookie.join(";") : (setCookie ?? "");
  const match = header.match(/aperta_session=([^;]+)/);
  if (!match) throw new Error("No session cookie was set");
  return match[1];
}
