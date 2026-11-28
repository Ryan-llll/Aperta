import { Router } from "express";
import { prisma } from "../data/db.js";
import { toProfile } from "../data/serializers.js";
import { type AuthedRequest, currentUser, requireAuth } from "../security/authenticate.js";
import { endSession } from "../security/sessions.js";
import { parseInput } from "../security/validate.js";
import { TzQuerySchema, UpdateProfileBodySchema, UsageBodySchema } from "../schemas.js";
import { getInsights } from "../services/insights.js";
import { getPortrait } from "../services/portrait.js";
import { invalidateUser, refreshCachedUser } from "../security/sessionCache.js";

export const meRouter = Router();
meRouter.use(requireAuth);


/** Saves the name and the "what helps me" answer. Only these fields can change (no mass assignment). */
meRouter.patch("/profile", async (req: AuthedRequest, res) => {
  const body = parseInput(UpdateProfileBodySchema, req.body);
  const user = await prisma.user.update({ where: { id: currentUser(req).id }, data: body });
  refreshCachedUser(user);
  res.json({ user: toProfile(user) });
});

/** The learning profile numbers (or a sample when there are too few answers). `tz`: the browser's time zone offset. */
meRouter.get("/insights", async (req: AuthedRequest, res) => {
  const { tz } = parseInput(TzQuerySchema, req.query);
  res.json(await getInsights(currentUser(req).id, tz));
});

/** Three sentences about how the student learns, worded by the AI from the numbers above. */
meRouter.get("/portrait", async (req: AuthedRequest, res) => {
  const { tz } = parseInput(TzQuerySchema, req.query);
  res.json(await getPortrait(currentUser(req).id, tz));
});

/** Counts one "read" (Read & Listen opened) or "listen" (a listen button pressed). */
meRouter.post("/usage", async (req: AuthedRequest, res) => {
  const { kind } = parseInput(UsageBodySchema, req.body);
  await prisma.user.update({ where: { id: currentUser(req).id }, data: kind === "read" ? { readCount: { increment: 1 } } : { listenCount: { increment: 1 } } });
  res.status(204).end();
});

/** Everything we store about the student, as one JSON download (right of access / portability). */
meRouter.get("/export", async (req: AuthedRequest, res) => {
  const user = currentUser(req);
  const userId = user.id;
  const [lectures, cards, reviews, mastery, banditArms, portrait, usage] = await Promise.all([
    prisma.lecture.findMany({ where: { userId }, include: { chunks: true, concepts: true, links: true } }),
    prisma.card.findMany({ where: { userId } }),
    prisma.reviewLog.findMany({ where: { userId } }),
    prisma.mastery.findMany({ where: { userId } }),
    prisma.banditArm.findMany({ where: { userId } }),
    prisma.portrait.findUnique({ where: { userId } }),
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { readCount: true, listenCount: true } }),
  ]);
  res.setHeader("Content-Disposition", 'attachment; filename="aperta-my-data.json"');
  res.json({ exportedAt: new Date().toISOString(), profile: toProfile(user), usage, portrait, lectures, cards, reviews, mastery, banditArms });
});

/** Deletes the account; cascading deletes remove every row that belongs to it. */
meRouter.delete("/", async (req: AuthedRequest, res) => {
  const userId = currentUser(req).id;
  await prisma.user.delete({ where: { id: userId } });
  invalidateUser(userId);
  await endSession(req, res);
  res.status(204).end();
});
