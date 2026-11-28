import type { User } from "@prisma/client";
import { Router, type Response } from "express";
import rateLimit from "express-rate-limit";
import { prisma } from "../db.js";
import { type AuthedRequest, requireAuth } from "../auth/middleware.js";
import { checkPassword, hashPassword } from "../auth/passwords.js";
import { endSession, startSession } from "../auth/sessions.js";
import { LoginBodySchema, RegisterBodySchema, type SupportPref, type UserProfile } from "../schemas.js";

export const authRouter = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  message: { error: "Too many tries. Please wait a few minutes." },
});

// Turns a database user into the profile the frontend sees (no password hash).
export function toProfile(user: User): UserProfile {
  return {
    id: user.id,
    email: user.email,
    isGuest: user.isGuest,
    supportPrefs: user.supportPrefs as SupportPref[],
    onboarded: user.onboarded,
  };
}

// Sends the profile back with the given status code.
function sendUser(res: Response, user: User, status = 200) {
  res.status(status).json({ user: toProfile(user) });
}

// Guests are real users with no email, so they can upgrade later without losing data.
authRouter.post("/guest", async (req: AuthedRequest, res) => {
  if (req.user) return sendUser(res, req.user);
  const user = await prisma.user.create({ data: { isGuest: true } });
  await startSession(user.id, res);
  sendUser(res, user, 201);
});

// Registers a new account, or upgrades the current guest in place.
authRouter.post("/register", async (req: AuthedRequest, res) => {
  const body = RegisterBodySchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Please use a valid email and a password of 8+ characters." });
    return;
  }
  const email = body.data.email.toLowerCase().trim();
  if (await prisma.user.findUnique({ where: { email } })) {
    res.status(409).json({ error: "An account with this email already exists." });
    return;
  }
  const data = { email, passwordHash: await hashPassword(body.data.password), isGuest: false };
  if (req.user?.isGuest) {
    return sendUser(res, await prisma.user.update({ where: { id: req.user.id }, data }));
  }
  const user = await prisma.user.create({ data });
  await startSession(user.id, res);
  sendUser(res, user, 201);
});

// Logs in with email and password.
authRouter.post("/login", loginLimiter, async (req, res) => {
  const body = LoginBodySchema.safeParse(req.body);
  const email = body.success ? body.data.email.toLowerCase().trim() : "";
  const user = email ? await prisma.user.findUnique({ where: { email } }) : null;
  const ok = user?.passwordHash && body.success && (await checkPassword(user.passwordHash, body.data.password));
  if (!user || !ok) {
    res.status(401).json({ error: "Email or password is not right." });
    return;
  }
  await startSession(user.id, res);
  sendUser(res, user);
});

// Logs out by deleting the session.
authRouter.post("/logout", async (req, res) => {
  await endSession(req, res);
  res.status(204).end();
});

// Returns the logged-in user.
authRouter.get("/me", requireAuth, (req: AuthedRequest, res) => sendUser(res, req.user!));
