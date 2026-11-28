import type { Prisma } from "@prisma/client";
import { prisma } from "../data/db.js";
import { ownedCardOr404 } from "../data/ownership.js";
import { toCardView } from "../data/serializers.js";
import { chooseArm, updateArm } from "../learning/bandit.js";
import { BKT, pickRootCause, updateMastery } from "../learning/mastery.js";
import { queueOrder, whyThisCard } from "../learning/scheduler.js";
import { scheduleCard } from "../learning/sm2.js";
import { classifySpeed, gradeFromOutcome, typicalMs } from "../learning/timing.js";
import type { ArmKey, NextCard, Outcome, ReviewResult } from "../schemas.js";
import { getArms } from "./arms.js";

type Tx = Prisma.TransactionClient;
const DAY_MS = 86_400_000;

/**
 * The next card for a study set: the scheduler orders due cards, the bandit picks the format,
 * and the scheduler explains the choice ("Why this card?"). One card query + the arms.
 */
export async function nextCard(userId: string, lectureId: string, prefs: string[]): Promise<NextCard> {
  const now = new Date();
  const [cards, arms] = await Promise.all([
    prisma.card.findMany({
      where: { userId, lectureId, OR: [{ dueAt: { lte: now } }, { reviewFirst: { not: null } }] },
      include: { concept: { select: { name: true, order: true } } },
    }),
    getArms(userId, prefs),
  ]);
  const queue = queueOrder(cards.map((c) => ({ ...c, conceptOrder: c.concept?.order ?? null })), now);
  const card = queue[0];
  if (!card) return { card: null, dueLeft: 0 };
  return { card: toCardView(card), armKey: chooseArm(arms), reason: whyThisCard(card, card.concept?.name ?? null, card.heading), dueLeft: queue.length };
}

/** The student's typical answer time, from their last 50 correct answers. */
async function studentTypicalMs(userId: string): Promise<number> {
  const recent = await prisma.reviewLog.findMany({ where: { userId, rating: { gte: 3 } }, orderBy: { at: "desc" }, take: 50, select: { ms: true } });
  return typicalMs(recent.map((r) => r.ms));
}

/** BKT update of one concept's mastery. Returns the value before and after. */
async function saveMastery(tx: Tx, userId: string, conceptId: string, correct: boolean) {
  const key = { userId_conceptId: { userId, conceptId } };
  const row = await tx.mastery.findUnique({ where: key });
  const from = row?.p ?? BKT.init;
  const p = updateMastery(from, correct);
  await tx.mastery.upsert({ where: key, update: { p }, create: { userId, conceptId, p } });
  return { from, p };
}

/** After "Again": put one card of the weakest prerequisite (mastery < 0.5) at the front of the queue. */
async function queueRootCause(tx: Tx, userId: string, conceptId: string, missedName: string) {
  const links = await tx.link.findMany({ where: { fromId: conceptId }, include: { to: { include: { mastery: { where: { userId } } } } } });
  const mastery = new Map(links.flatMap((l) => l.to.mastery.map((m) => [m.conceptId, m.p] as const)));
  const rootId = pickRootCause(links.map((l) => l.toId), mastery);
  const root = links.find((l) => l.toId === rootId)?.to;
  if (!root) return null;
  const card = await tx.card.findFirst({ where: { userId, conceptId: root.id }, orderBy: { dueAt: "asc" } });
  if (!card) return null;
  await tx.card.update({ where: { id: card.id }, data: { reviewFirst: missedName } });
  return { conceptId: root.id, name: root.name };
}

/** Beta-Bernoulli update of the format that was shown. Good/Easy = success. */
async function saveArm(tx: Tx, userId: string, armKey: ArmKey, success: boolean) {
  const key = { userId_armKey: { userId, armKey } };
  const arm = await tx.banditArm.findUnique({ where: key });
  const next = updateArm({ armKey, alpha: arm?.alpha ?? 2, beta: arm?.beta ?? 2 }, success ? 1 : 0);
  await tx.banditArm.upsert({ where: key, update: next, create: { userId, ...next } });
}

/**
 * Records one answer ("Got it" / "Not yet"), in one transaction:
 * - the outcome and the answer time become a grade (fast Got it = Easy, slow Got it = Hard,
 *   Not yet = Again; speed compared with the student's own typical time);
 * - SM-2 reschedules the card with that grade;
 * - the bandit learns about the format; BKT updates mastery;
 * - on "Again" the weakest prerequisite is queued next;
 * - the log keeps why the card was shown, the speed, the interval and the mastery change.
 */
export async function recordReview(userId: string, cardId: string, outcome: Outcome, armKey: ArmKey, ms: number): Promise<ReviewResult> {
  const [card, typical] = await Promise.all([ownedCardOr404(userId, cardId), studentTypicalMs(userId)]);
  const reason = whyThisCard({ ...card, conceptOrder: null }, card.concept?.name ?? null, card.heading);
  const speed = classifySpeed(ms, typical);
  const rating = gradeFromOutcome(outcome, speed);
  const sm2 = scheduleCard(card, rating);
  const intervalDays = sm2.intervalDays;
  const dueAt = new Date(Date.now() + intervalDays * DAY_MS);

  return prisma.$transaction(async (tx) => {
    await tx.card.update({ where: { id: card.id }, data: { dueAt, intervalDays, ease: sm2.ease, reps: sm2.reps, lapses: sm2.lapses, reviewFirst: null } });
    await saveArm(tx, userId, armKey, rating >= 3);
    const mastery = card.concept ? await saveMastery(tx, userId, card.concept.id, rating >= 3) : null;
    const rootCause = card.concept && rating === 1 ? await queueRootCause(tx, userId, card.concept.id, card.concept.name) : null;
    await tx.reviewLog.create({
      data: {
        userId,
        cardId: card.id,
        rating,
        armKey,
        ms,
        speed,
        intervalDays,
        reasonKind: reason.kind,
        reasonDetail: reason.kind === "root" ? reason.missed : null,
        masteryFrom: mastery?.from ?? null,
        masteryTo: mastery?.p ?? null,
      },
    });
    return {
      rating,
      rootCause,
      nextDueAt: dueAt.toISOString(),
      intervalDays,
      speed,
      ms,
      mastery: card.concept && mastery ? { conceptId: card.concept.id, name: card.concept.name, from: mastery.from, p: mastery.p } : null,
    };
  });
}
