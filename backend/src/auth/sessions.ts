import crypto from "node:crypto";
import type { Request, Response } from "express";
import { prisma } from "../db.js";

export const SESSION_COOKIE = "aperta_session";
const SESSION_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

// Hashes a session token so the database never holds the real one.
export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

// Creates a session row and sends the raw token in an httpOnly cookie.
export async function startSession(userId: string, res: Response): Promise<void> {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * DAY_MS);
  await prisma.session.create({ data: { userId, tokenHash: hashToken(token), expiresAt } });
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * DAY_MS,
  });
}

// Reads the session token from the Cookie header, if there is one.
export function readToken(req: Request): string | null {
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === SESSION_COOKIE) return decodeURIComponent(rest.join("="));
  }
  return null;
}

// Deletes the current session and clears the cookie.
export async function endSession(req: Request, res: Response): Promise<void> {
  const token = readToken(req);
  if (token) await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  res.clearCookie(SESSION_COOKIE, { path: "/" });
}
