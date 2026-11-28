import { Router } from "express";
import argon2 from "argon2";
import rateLimit from "express-rate-limit";
import { prisma } from "../db.js";
import { LoginBodySchema, RegisterBodySchema } from "../schemas.js";
import {
  type AuthenticatedRequest,
  requireAuth,
} from "./middleware.js";
import {
  createSessionForUser,
  deleteSessionByToken,
  extractSessionToken,
} from "./sessions.js";

export const authRouter = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many login attempts. Please try again later." },
});

function serializeUser(user: NonNullable<AuthenticatedRequest["user"]>) {
  return {
    id: user.id,
    email: user.email,
    isGuest: user.isGuest,
    supportPrefs: user.supportPrefs,
    bridgeLangs: user.bridgeLangs,
    consentAt: user.consentAt ? user.consentAt.toISOString() : null,
    createdAt: user.createdAt.toISOString(),
  };
}

/**
 * POST /api/auth/guest
 * Creates a real User row with isGuest=true and issues an httpOnly session cookie.
 */
authRouter.post("/guest", async (req: AuthenticatedRequest, res, next) => {
  try {
    if (req.user) {
      res.json({ user: serializeUser(req.user) });
      return;
    }

    const user = await prisma.user.create({
      data: {
        isGuest: true,
        supportPrefs: [],
        bridgeLangs: ["fr", "ary"],
      },
    });

    await createSessionForUser(user.id, res);
    res.status(201).json({
      user: {
        id: user.id,
        email: user.email,
        isGuest: user.isGuest,
        supportPrefs: user.supportPrefs,
        bridgeLangs: user.bridgeLangs,
        consentAt: null,
        createdAt: user.createdAt.toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/auth/register
 * If the caller is currently a guest, upgrades that guest account in-place
 * so all existing lectures, cards, and review logs are preserved.
 */
authRouter.post("/register", async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = RegisterBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid registration payload", details: parsed.error.flatten() });
      return;
    }

    const email = parsed.data.email.toLowerCase().trim();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      res.status(409).json({ error: "An account with this email already exists." });
      return;
    }

    const passwordHash = await argon2.hash(parsed.data.password);

    if (req.user && req.user.isGuest) {
      const upgraded = await prisma.user.update({
        where: { id: req.user.id },
        data: {
          email,
          passwordHash,
          isGuest: false,
        },
      });
      res.json({
        user: {
          id: upgraded.id,
          email: upgraded.email,
          isGuest: upgraded.isGuest,
          supportPrefs: upgraded.supportPrefs,
          bridgeLangs: upgraded.bridgeLangs,
          consentAt: upgraded.consentAt ? upgraded.consentAt.toISOString() : null,
          createdAt: upgraded.createdAt.toISOString(),
        },
      });
      return;
    }

    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        isGuest: false,
        supportPrefs: [],
        bridgeLangs: ["fr", "ary"],
      },
    });
    await createSessionForUser(user.id, res);
    res.status(201).json({
      user: {
        id: user.id,
        email: user.email,
        isGuest: user.isGuest,
        supportPrefs: user.supportPrefs,
        bridgeLangs: user.bridgeLangs,
        consentAt: null,
        createdAt: user.createdAt.toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/login", loginLimiter, async (req, res, next) => {
  try {
    const parsed = LoginBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid email or password format." });
      return;
    }

    const email = parsed.data.email.toLowerCase().trim();
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.passwordHash) {
      res.status(401).json({ error: "Invalid email or password." });
      return;
    }

    const ok = await argon2.verify(user.passwordHash, parsed.data.password);
    if (!ok) {
      res.status(401).json({ error: "Invalid email or password." });
      return;
    }

    await createSessionForUser(user.id, res);
    res.json({
      user: {
        id: user.id,
        email: user.email,
        isGuest: user.isGuest,
        supportPrefs: user.supportPrefs,
        bridgeLangs: user.bridgeLangs,
        consentAt: user.consentAt ? user.consentAt.toISOString() : null,
        createdAt: user.createdAt.toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/logout", async (req, res, next) => {
  try {
    const rawToken = extractSessionToken(req);
    if (rawToken) {
      await deleteSessionByToken(rawToken, res);
    } else {
      res.clearCookie("claro_session", { path: "/" });
    }
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

authRouter.get("/me", requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: serializeUser(req.user!) });
});
