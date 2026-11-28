import type { User } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";
import { HttpError } from "./httpErrors.js";
import { findSession, readToken } from "./sessions.js";

export interface AuthedRequest extends Request {
  user?: User;
}

/** Reads the session cookie and, if it is valid, puts the logged-in user on req.user. */
export async function attachUser(req: AuthedRequest, _res: Response, next: NextFunction) {
  const token = readToken(req);
  if (token) {
    const session = await findSession(token);
    if (session) req.user = session.user;
  }
  next();
}

/** Blocks the request with 401 when nobody is logged in. */
export function requireAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  if (!req.user) throw new HttpError(401, "Please log in first.");
  next();
}

/** The logged-in user. Only call after requireAuth. */
export function currentUser(req: AuthedRequest): User {
  if (!req.user) throw new HttpError(401, "Please log in first.");
  return req.user;
}
