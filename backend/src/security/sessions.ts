import crypto from "node:crypto";
import type { Request, Response } from "express";
import { isProduction } from "../config.js";
import { prisma } from "../data/db.js";
import { cacheSession, getCachedSession, invalidateToken } from "./sessionCache.js";

/**
 * Server-side sessions.
 * - The browser gets a random 256-bit token in an httpOnly cookie (JavaScript cannot read it).
 * - The database stores only SHA-256(token), so a leaked database gives no usable sessions.
 * - Sessions expire after 7 idle days, and after 30 days no matter what.
 * - A new session is issued on every login or sign-up, and the old one is deleted
 *   (protects against session fixation).
 */
export const SESSION_COOKIE = "aperta_session";
const DAY_MS = 24 * 60 * 60 * 1000;
export const IDLE_TIMEOUT_MS = 7 * DAY_MS;
export const ABSOLUTE_TIMEOUT_MS = 30 * DAY_MS;
// Only write lastSeenAt at most once per minute, to avoid a database write on every request.
const TOUCH_EVERY_MS = 60 * 1000;

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function cookieOptions() {
  return { httpOnly: true, sameSite: "lax" as const, secure: isProduction, path: "/" };
}

export function readToken(req: Request): string | null {
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === SESSION_COOKIE) return decodeURIComponent(rest.join("="));
  }
  return null;
}

/** Creates a fresh session (deleting the current one, if any) and sets the cookie. */
export async function startSession(req: Request, res: Response, userId: string): Promise<void> {
  await revokeCurrentSession(req);
  const token = crypto.randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + ABSOLUTE_TIMEOUT_MS);
  await prisma.session.create({ data: { userId, tokenHash: hashToken(token), expiresAt } });
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions(), maxAge: ABSOLUTE_TIMEOUT_MS });
}

export async function revokeCurrentSession(req: Request): Promise<void> {
  const token = readToken(req);
  if (!token) return;
  invalidateToken(hashToken(token));
  await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
}

export async function endSession(req: Request, res: Response): Promise<void> {
  await revokeCurrentSession(req);
  res.clearCookie(SESSION_COOKIE, cookieOptions());
}

/** True when the session passed its absolute expiry or has been idle too long. */
export function isExpired(session: { expiresAt: Date; lastSeenAt: Date }, now = Date.now()): boolean {
  return session.expiresAt.getTime() <= now || session.lastSeenAt.getTime() + IDLE_TIMEOUT_MS <= now;
}

/**
 * Looks up the session for a token: from the 60-second cache when possible, otherwise one
 * query (session + user). Expired sessions are deleted and treated as missing.
 */
export async function findSession(token: string) {
  const tokenHash = hashToken(token);
  const cached = getCachedSession(tokenHash);
  if (cached && !isExpired(cached)) return cached;
  const session = await prisma.session.findUnique({ where: { tokenHash }, include: { user: true } });
  if (!session || isExpired(session)) {
    invalidateToken(tokenHash);
    if (session) await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
    return null;
  }
  if (Date.now() - session.lastSeenAt.getTime() > TOUCH_EVERY_MS) {
    session.lastSeenAt = new Date();
    await prisma.session.update({ where: { id: session.id }, data: { lastSeenAt: session.lastSeenAt } }).catch(() => undefined);
  }
  cacheSession(session);
  return session;
}

/** Removes expired sessions. Called on startup and once an hour. */
export function deleteExpiredSessions() {
  const idleCutoff = new Date(Date.now() - IDLE_TIMEOUT_MS);
  return prisma.session.deleteMany({ where: { OR: [{ expiresAt: { lte: new Date() } }, { lastSeenAt: { lte: idleCutoff } }] } });
}
