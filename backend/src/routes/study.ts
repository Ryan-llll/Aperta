import type { Card } from "@prisma/client";
import { Router } from "express";
import { prisma } from "../db.js";
import { type AuthedRequest, requireAuth } from "../auth/middleware.js";
import { chooseArm, initialArmsForPrefs, updateArm } from "../learning/bandit.js";
import { BKT, pickRootCause, updateMastery } from "../learning/mastery.js";
import { scheduleCard } from "../learning/sm2.js";
import { type ArmKey, type CardReason, ReviewSubmitBodySchema, type SupportPref } from "../schemas.js";
import { toCardView } from "./lectures.js";
import { getProgress } from "./progress.js";

export const studyRouter = Router();
studyRouter.use(requireAuth);

// The student's three card-format arms. Created on first use, nudged by onboarding answers.
export async function getArms(userId: string, prefs: string[]) {
  const existing = await prisma.banditArm.findMany({ where: { userId } });
  if (existing.length > 0) return existing.map((a) => ({ ...a, armKey: a.armKey as ArmKey }));
  const arms = initialArmsForPrefs(prefs as SupportPref[]);
  await prisma.banditArm.createMany({ data: arms.map((a) => ({ userId, ...a })), skipDuplicates: true });
  return arms;
}

// The card to show next: a "review first" card if one is waiting, otherwise the most
// overdue card. New cards come in teaching order, so basics come first.
async function pickNextCard(userId: string, lectureId: string) {
  const include = { concept: true };
  const boosted = await prisma.card.findFirst({ where: { userId, lectureId, reviewFirst: { not: null } }, include });
  if (boosted) return boosted;
  return prisma.card.findFirst({
    where: { userId, lectureId, dueAt: { lte: new Date() } },
    orderBy: [{ dueAt: "asc" }, { concept: { order: "asc" } }],
    include,
  });
}

// One reason per card, shown as "Why this card?".
function whyThisCard(card: Card, conceptName: string | null): CardReason {
  if (card.reviewFirst) return { kind: "root", missed: card.reviewFirst, concept: conceptName ?? card.heading };
  if (card.reps === 0 && card.lapses === 0) return { kind: "new" };
  if (card.lapses > 0) return { kind: "hard" };
  return { kind: "due" };
}

// Next card for a study set, with the chosen format and the reason.
studyRouter.get("/next", async (req: AuthedRequest, res) => {
  const user = req.user!;
  const card = await pickNextCard(user.id, String(req.query.lectureId ?? ""));
  if (!card) {
    res.json({ card: null });
    return;
  }
  const armKey = chooseArm(await getArms(user.id, user.supportPrefs));
  res.json({ card: toCardView(card), armKey, reason: whyThisCard(card, card.concept?.name ?? null) });
});

// Updates the student's mastery of a concept after one answer (BKT).
async function saveMastery(userId: string, conceptId: string, correct: boolean) {
  const row = await prisma.mastery.findUnique({ where: { userId_conceptId: { userId, conceptId } } });
  const p = updateMastery(row?.p ?? BKT.init, correct);
  await prisma.mastery.upsert({
    where: { userId_conceptId: { userId, conceptId } },
    update: { p },
    create: { userId, conceptId, p },
  });
}

// After "Again": find the weakest prerequisite and put one of its cards first in line.
async function queueRootCause(userId: string, conceptId: string, missedName: string) {
  const links = await prisma.link.findMany({ where: { fromId: conceptId }, include: { to: true } });
  const ids = links.map((l) => l.toId);
  const rows = await prisma.mastery.findMany({ where: { userId, conceptId: { in: ids } } });
  const rootId = pickRootCause(ids, new Map(rows.map((m) => [m.conceptId, m.p])));
  const root = links.find((l) => l.toId === rootId)?.to;
  const card = root && (await prisma.card.findFirst({ where: { userId, conceptId: root.id } }));
  if (!root || !card) return null;
  await prisma.card.update({ where: { id: card.id }, data: { reviewFirst: missedName } });
  return { conceptId: root.id, name: root.name };
}

// Saves the new schedule (SM-2), the review log and the format result (bandit).
async function saveReview(card: Card, rating: 1 | 2 | 3 | 4, armKey: ArmKey, ms: number) {
  const { dueAt, intervalDays, ease, reps, lapses } = scheduleCard(card, rating);
  const userId = card.userId;
  const arm = await prisma.banditArm.findUnique({ where: { userId_armKey: { userId, armKey } } });
  const next = updateArm({ armKey, alpha: arm?.alpha ?? 2, beta: arm?.beta ?? 2 }, rating >= 3 ? 1 : 0);
  await prisma.$transaction([
    prisma.card.update({
      where: { id: card.id },
      data: { dueAt, intervalDays, ease, reps, lapses, reviewFirst: null },
    }),
    prisma.reviewLog.create({ data: { userId, cardId: card.id, rating, armKey, ms } }),
    prisma.banditArm.upsert({
      where: { userId_armKey: { userId, armKey } },
      update: { alpha: next.alpha, beta: next.beta },
      create: { userId, armKey, alpha: next.alpha, beta: next.beta },
    }),
  ]);
}

// Records one answer. On "Again", also returns the prerequisite that will be reviewed next.
studyRouter.post("/review", async (req: AuthedRequest, res) => {
  const body = ReviewSubmitBodySchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "That answer could not be saved." });
    return;
  }
  const { cardId, rating, armKey, ms } = body.data;
  const userId = req.user!.id;
  const card = await prisma.card.findFirst({ where: { id: cardId, userId }, include: { concept: true } });
  if (!card) {
    res.status(404).json({ error: "Card not found." });
    return;
  }
  await saveReview(card, rating, armKey, ms);
  let rootCause = null;
  if (card.concept) {
    await saveMastery(userId, card.concept.id, rating >= 3);
    if (rating === 1) rootCause = await queueRootCause(userId, card.concept.id, card.concept.name);
  }
  res.json({ rootCause });
});

// Due today, mastered concepts, weak concepts and what to study next.
studyRouter.get("/progress", async (req: AuthedRequest, res) => {
  res.json(await getProgress(req.user!.id));
});
