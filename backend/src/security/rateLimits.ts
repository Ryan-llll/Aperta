import rateLimit from "express-rate-limit";
import type { AuthedRequest } from "./authenticate.js";

/**
 * Rate limits slow down password guessing, account spam and abuse of the paid AI call.
 * Each limiter answers 429 with a friendly message and standard RateLimit headers.
 */
const common = { standardHeaders: "draft-7" as const, legacyHeaders: false };

/** Every API request: a generous cap per IP address. */
export const apiLimiter = rateLimit({
  ...common,
  windowMs: 60 * 1000,
  limit: 300,
  message: { error: "Too many requests. Please slow down for a minute." },
});

/** Login and sign-up: per IP + email, so one person cannot try many passwords. */
export const loginLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 10,
  keyGenerator: (req) => `${req.ip}|${String(req.body?.email ?? "").toLowerCase()}`,
  message: { error: "Too many tries. Please wait 15 minutes." },
});

/** Guest accounts: per IP. */
export const guestLimiter = rateLimit({
  ...common,
  windowMs: 60 * 60 * 1000,
  limit: 30,
  message: { error: "Too many new guest accounts. Please try again later." },
});

/** Uploads (each one may call Gemini): per user. */
export const uploadLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 20,
  keyGenerator: (req) => `user:${(req as AuthedRequest).user?.id ?? req.ip}`,
  message: { error: "That is a lot of uploads. Please wait a few minutes." },
});
