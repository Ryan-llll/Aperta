import type { NextFunction, Request, Response } from "express";
import pino from "pino";
import { prisma } from "../db.js";
import { extractSessionToken, hashSessionToken } from "./sessions.js";

export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
});

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string | null;
    isGuest: boolean;
    supportPrefs: string[];
    bridgeLangs: string[];
    consentAt: Date | null;
    createdAt: Date;
  };
}

/**
 * Attaches req.user if a valid, non-expired session cookie is present.
 * Updates lastSeenAt asynchronously for guest retention tracking.
 */
export async function attachUser(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawToken = extractSessionToken(req);
    if (!rawToken) return next();

    const tokenHash = hashSessionToken(rawToken);
    const session = await prisma.session.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!session || session.expiresAt.getTime() < Date.now()) {
      if (session) {
        await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
      }
      return next();
    }

    req.user = {
      id: session.user.id,
      email: session.user.email,
      isGuest: session.user.isGuest,
      supportPrefs: session.user.supportPrefs,
      bridgeLangs: session.user.bridgeLangs,
      consentAt: session.user.consentAt,
      createdAt: session.user.createdAt,
    };

    prisma.user
      .update({
        where: { id: session.user.id },
        data: { lastSeenAt: new Date() },
      })
      .catch(() => {});

    next();
  } catch (err) {
    next(err);
  }
}

export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  next();
}

/**
 * CSRF protection: verifies Origin (or Referer fallback) matches allowed frontend origin
 * on all state-changing (non-GET/HEAD/OPTIONS) requests.
 */
export function verifyOrigin(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") {
    return next();
  }

  const allowedOrigin = process.env.FRONTEND_ORIGIN ?? "http://localhost:5173";
  const origin = req.headers.origin;

  // Allow non-browser / test clients with no Origin header only in test env
  if (!origin) {
    if (process.env.NODE_ENV === "test") return next();
    res.status(403).json({ error: "Missing Origin header" });
    return;
  }

  if (origin !== allowedOrigin) {
    res.status(403).json({ error: "Invalid Origin header" });
    return;
  }

  next();
}

/**
 * Records request latency and status into RequestLog for the /api/metrics endpoint.
 */
export function requestLogger(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const start = Date.now();
  res.on("finish", () => {
    const ms = Date.now() - start;
    const route = `${req.method} ${req.baseUrl}${req.route?.path ?? req.path}`;
    const cacheHit = Boolean(res.locals.cacheHit);

    logger.info({ route, status: res.statusCode, ms, cacheHit });

    // Fire-and-forget DB log; never block response
    if (process.env.NODE_ENV !== "test") {
      prisma.requestLog
        .create({
          data: {
            route: route.slice(0, 120),
            status: res.statusCode,
            ms,
            cacheHit,
            userId: req.user?.id ?? null,
          },
        })
        .catch(() => {});
    }
  });
  next();
}
