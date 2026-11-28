import type { User } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";
import { prisma } from "../db.js";
import { hashToken, readToken } from "./sessions.js";

export interface AuthedRequest extends Request {
  user?: User;
}

// Looks up the session cookie and puts the logged-in user on req.user.
export async function attachUser(req: AuthedRequest, _res: Response, next: NextFunction) {
  const token = readToken(req);
  if (!token) return next();
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  });
  if (session && session.expiresAt.getTime() > Date.now()) {
    req.user = session.user;
  } else if (session) {
    await prisma.session.delete({ where: { id: session.id } });
  }
  next();
}

// Stops the request with 401 when nobody is logged in.
export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    res.status(401).json({ error: "Please log in first." });
    return;
  }
  next();
}

// CSRF guard: any request that changes data must come from our own frontend.
export function verifyOrigin(req: Request, res: Response, next: NextFunction) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  const origin = req.headers.origin;
  const allowed = process.env.FRONTEND_ORIGIN ?? "http://localhost:5173";
  if (!origin && process.env.NODE_ENV === "test") return next();
  if (origin !== allowed) {
    res.status(403).json({ error: "Request blocked: unknown origin." });
    return;
  }
  next();
}
