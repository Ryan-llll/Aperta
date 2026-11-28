import type { NextFunction, Request, Response } from "express";
import { config } from "../config.js";
import { HttpError } from "./httpErrors.js";

/**
 * CSRF protection for cookie-based sessions, in three layers:
 * 1. The session cookie is SameSite=Lax, so other sites cannot send it with POST/PATCH/DELETE.
 * 2. Fetch Metadata: browsers send Sec-Fetch-Site. A state-changing request marked
 *    "cross-site" is rejected.
 * 3. Origin check: a state-changing request must carry an Origin header equal to our frontend.
 * Safe methods (GET, HEAD, OPTIONS) never change data, so they are not checked.
 */
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function verifyOrigin(req: Request, _res: Response, next: NextFunction) {
  if (SAFE_METHODS.has(req.method)) return next();
  const fetchSite = req.headers["sec-fetch-site"];
  if (fetchSite === "cross-site") throw new HttpError(403, "Request blocked: it came from another site.");
  const origin = req.headers.origin;
  // Test clients (supertest) send no Origin; browsers always do on these methods.
  if (!origin && config.NODE_ENV === "test") return next();
  if (origin !== config.FRONTEND_ORIGIN) throw new HttpError(403, "Request blocked: unknown origin.");
  next();
}
