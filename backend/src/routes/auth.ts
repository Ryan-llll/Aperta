import { Router } from "express";
import { prisma } from "../data/db.js";
import { toProfile } from "../data/serializers.js";
import { type AuthedRequest, currentUser, requireAuth } from "../security/authenticate.js";
import { HttpError } from "../security/httpErrors.js";
import { checkPassword, dummyPasswordCheck, hashPassword } from "../security/passwords.js";
import { guestLimiter, loginLimiter } from "../security/rateLimits.js";
import { endSession, startSession } from "../security/sessions.js";
import { parseInput } from "../security/validate.js";
import { LoginBodySchema, RegisterBodySchema } from "../schemas.js";

export const authRouter = Router();

/** Guests are real users without an email, so they can sign up later and keep everything. */
authRouter.post("/guest", guestLimiter, async (req: AuthedRequest, res) => {
  if (req.user) {
    res.json({ user: toProfile(req.user) });
    return;
  }
  const user = await prisma.user.create({ data: { isGuest: true } });
  await startSession(req, res, user.id);
  res.status(201).json({ user: toProfile(user) });
});

/**
 * Sign up. A guest is upgraded in place (same user id, so all study sets and progress stay).
 * The session is rotated either way.
 */
authRouter.post("/register", loginLimiter, async (req: AuthedRequest, res) => {
  const body = parseInput(RegisterBodySchema, req.body);
  const email = body.email.toLowerCase().trim();
  if (await prisma.user.findUnique({ where: { email } })) {
    throw new HttpError(409, "An account with this email already exists.");
  }
  const data = { email, passwordHash: await hashPassword(body.password), isGuest: false };
  const upgrade = req.user?.isGuest === true;
  const user = upgrade ? await prisma.user.update({ where: { id: req.user!.id }, data }) : await prisma.user.create({ data });
  await startSession(req, res, user.id);
  res.status(upgrade ? 200 : 201).json({ user: toProfile(user) });
});

/** Log in. Same message and similar timing whether the email or the password was wrong. */
authRouter.post("/login", loginLimiter, async (req, res) => {
  const body = parseInput(LoginBodySchema, req.body);
  const user = await prisma.user.findUnique({ where: { email: body.email.toLowerCase().trim() } });
  const ok = user?.passwordHash ? await checkPassword(user.passwordHash, body.password) : await dummyPasswordCheck(body.password);
  if (!user || !ok) throw new HttpError(401, "Email or password is not right.");
  await startSession(req, res, user.id);
  res.json({ user: toProfile(user) });
});

authRouter.post("/logout", async (req, res) => {
  await endSession(req, res);
  res.status(204).end();
});

authRouter.get("/me", requireAuth, (req: AuthedRequest, res) => {
  res.json({ user: toProfile(currentUser(req)) });
});
