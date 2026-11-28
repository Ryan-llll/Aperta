import { Router } from "express";
import { prisma } from "../db.js";
import { type AuthedRequest, requireAuth } from "../auth/middleware.js";
import { endSession } from "../auth/sessions.js";
import { bestArm } from "../learning/bandit.js";
import { type Learned, type SupportPref, UpdateProfileBodySchema } from "../schemas.js";
import { toProfile } from "./auth.js";
import { getArms } from "./study.js";

export const meRouter = Router();
meRouter.use(requireAuth);

// We only name a best card format after this many answers.
const ANSWERS_BEFORE_GUESSING = 5;

// Saves the onboarding answer ("what helps you?") and marks onboarding as done.
meRouter.patch("/profile", async (req: AuthedRequest, res) => {
  const body = UpdateProfileBodySchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "Those preferences could not be saved." });
    return;
  }
  const user = await prisma.user.update({ where: { id: req.user!.id }, data: body.data });
  res.json({ user: toProfile(user) });
});

// What Aperta has learned about the student, in a form the frontend can say in plain words.
meRouter.get("/learned", async (req: AuthedRequest, res) => {
  const user = req.user!;
  const answers = await prisma.reviewLog.count({ where: { userId: user.id } });
  const arms = await getArms(user.id, user.supportPrefs);
  const learned: Learned = {
    supportPrefs: user.supportPrefs as SupportPref[],
    bestFormat: answers >= ANSWERS_BEFORE_GUESSING ? bestArm(arms) : null,
  };
  res.json(learned);
});

// Everything we store about the student, as one JSON download.
meRouter.get("/export", async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const [lectures, cards, reviews, mastery, banditArms] = await Promise.all([
    prisma.lecture.findMany({ where: { userId }, include: { chunks: true, concepts: true, links: true } }),
    prisma.card.findMany({ where: { userId } }),
    prisma.reviewLog.findMany({ where: { userId } }),
    prisma.mastery.findMany({ where: { userId } }),
    prisma.banditArm.findMany({ where: { userId } }),
  ]);
  res.setHeader("Content-Disposition", 'attachment; filename="aperta-my-data.json"');
  res.json({ profile: toProfile(req.user!), lectures, cards, reviews, mastery, banditArms });
});

// Deletes the account and, through cascading deletes, everything linked to it.
meRouter.delete("/", async (req: AuthedRequest, res) => {
  await prisma.user.delete({ where: { id: req.user!.id } });
  await endSession(req, res);
  res.status(204).end();
});
