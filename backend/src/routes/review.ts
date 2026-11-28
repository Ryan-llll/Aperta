import { Router } from "express";
import { prisma } from "../db.js";
import { type AuthenticatedRequest, requireAuth } from "../auth/middleware.js";
import {
  type ArmKey,
  ArmKeySchema,
  ReviewSubmitBodySchema,
  type SupportPref,
  SupportPrefSchema,
} from "../schemas.js";
import { chooseArm, initialArmsForPrefs, updateArm } from "../learning/bandit.js";
import { scheduleCard } from "../learning/sm2.js";

export const reviewRouter = Router();

reviewRouter.use(requireAuth);

function getEffectiveNow(req: AuthenticatedRequest): Date {
  if (process.env.NODE_ENV !== "production") {
    const offsetHeader = req.headers["x-dev-clock-offset-days"];
    const days = Number(offsetHeader);
    if (!Number.isNaN(days) && Number.isFinite(days)) {
      return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    }
  }
  return new Date();
}

async function getOrInitUserArms(userId: string, prefs: string[]) {
  const existing = await prisma.banditArm.findMany({ where: { userId } });
  if (existing.length > 0) {
    return existing.map((a) => ({
      armKey: ArmKeySchema.parse(a.armKey),
      alpha: a.alpha,
      beta: a.beta,
    }));
  }

  const validPrefs = prefs
    .map((p) => SupportPrefSchema.safeParse(p))
    .filter((r): r is { success: true; data: SupportPref } => r.success)
    .map((r) => r.data);

  const defaults = initialArmsForPrefs(validPrefs);
  await prisma.banditArm.createMany({
    data: defaults.map((a) => ({
      userId,
      armKey: a.armKey,
      alpha: a.alpha,
      beta: a.beta,
    })),
    skipDuplicates: true,
  });
  return defaults;
}

reviewRouter.get("/next", async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.id;
    const lectureId =
      typeof req.query.lectureId === "string" && req.query.lectureId.length > 0
        ? req.query.lectureId
        : undefined;
    const now = getEffectiveNow(req);

    const card = await prisma.card.findFirst({
      where: {
        userId,
        ...(lectureId ? { lectureId } : {}),
        dueAt: { lte: now },
      },
      orderBy: { dueAt: "asc" },
    });

    if (!card) {
      res.json({ card: null, armKey: null });
      return;
    }

    const arms = await getOrInitUserArms(userId, req.user!.supportPrefs);
    const armKey = chooseArm(arms);

    res.json({
      armKey,
      card: {
        id: card.id,
        lectureId: card.lectureId,
        heading: card.heading,
        bullets: card.bullets as string[],
        question: card.question,
        answer: card.answer,
        sourceIdx: card.sourceIdx,
        dueAt: card.dueAt.toISOString(),
        intervalDays: card.intervalDays,
        ease: card.ease,
        reps: card.reps,
        lapses: card.lapses,
      },
    });
  } catch (err) {
    next(err);
  }
});

reviewRouter.post("/", async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = ReviewSubmitBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid review payload", details: parsed.error.flatten() });
      return;
    }

    const userId = req.user!.id;
    const { cardId, rating, armKey, ms } = parsed.data;
    const now = getEffectiveNow(req);

    const card = await prisma.card.findFirst({
      where: { id: cardId, userId },
    });
    if (!card) {
      res.status(404).json({ error: "Card not found." });
      return;
    }

    const nextSm2 = scheduleCard(
      {
        intervalDays: card.intervalDays,
        ease: card.ease,
        reps: card.reps,
        lapses: card.lapses,
      },
      rating,
      now
    );

    const reward: 0 | 1 = rating >= 3 ? 1 : 0;

    await prisma.$transaction(async (tx) => {
      await tx.card.update({
        where: { id: card.id },
        data: {
          intervalDays: nextSm2.intervalDays,
          ease: nextSm2.ease,
          reps: nextSm2.reps,
          lapses: nextSm2.lapses,
          dueAt: nextSm2.dueAt,
        },
      });

      await tx.reviewLog.create({
        data: {
          userId,
          cardId: card.id,
          rating,
          armKey,
          ms,
        },
      });

      const existingArm = await tx.banditArm.findUnique({
        where: { userId_armKey: { userId, armKey } },
      });

      const updatedArm = updateArm(
        {
          armKey: armKey as ArmKey,
          alpha: existingArm?.alpha ?? 2,
          beta: existingArm?.beta ?? 2,
        },
        reward
      );

      await tx.banditArm.upsert({
        where: { userId_armKey: { userId, armKey } },
        update: { alpha: updatedArm.alpha, beta: updatedArm.beta },
        create: {
          userId,
          armKey,
          alpha: updatedArm.alpha,
          beta: updatedArm.beta,
        },
      });
    });

    res.json({
      updated: {
        id: card.id,
        dueAt: nextSm2.dueAt.toISOString(),
        intervalDays: nextSm2.intervalDays,
        ease: nextSm2.ease,
        reps: nextSm2.reps,
        lapses: nextSm2.lapses,
      },
    });
  } catch (err) {
    next(err);
  }
});

reviewRouter.get("/progress", async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.id;
    const now = getEffectiveNow(req);

    const [dueToday, mastered, totalCards, weakCards, arms] = await Promise.all([
      prisma.card.count({ where: { userId, dueAt: { lte: now } } }),
      prisma.card.count({ where: { userId, intervalDays: { gte: 21 } } }),
      prisma.card.count({ where: { userId } }),
      prisma.card.findMany({
        where: { userId, lapses: { gt: 0 } },
        orderBy: { lapses: "desc" },
        take: 5,
        select: { id: true, heading: true, lapses: true, lectureId: true },
      }),
      getOrInitUserArms(userId, req.user!.supportPrefs),
    ]);

    res.json({
      dueToday,
      mastered,
      totalCards,
      weakTerms: weakCards,
      banditArms: arms,
    });
  } catch (err) {
    next(err);
  }
});
