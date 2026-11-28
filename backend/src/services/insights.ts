import { prisma } from "../data/db.js";
import { computeProfile, PROFILE_MIN_ANSWERS, sampleLogs } from "../learning/profile.js";
import type { LearningInsights, ProfileStats } from "../schemas.js";

const SAMPLE_USAGE = { read: 4, listen: 9 };

/** The student's numbers: format, time of day, session length, reading vs listening, weakest ideas. */
export async function loadProfileStats(userId: string, tzOffsetMin: number) {
  const [user, logs, lectures] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { readCount: true, listenCount: true } }),
    prisma.reviewLog.findMany({
      where: { userId },
      orderBy: { at: "desc" },
      take: 1000,
      select: { at: true, armKey: true, rating: true, ms: true, speed: true, reasonKind: true, reasonDetail: true, card: { select: { heading: true } } },
    }),
    prisma.lecture.findMany({
      where: { userId, status: "READY" },
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true, filename: true, concepts: { orderBy: { order: "asc" }, select: { id: true, name: true, mastery: { where: { userId }, select: { p: true } } } } },
    }),
  ]);
  const concepts = lectures.map((l) => ({
    lectureId: l.id,
    lectureTitle: l.title ?? l.filename,
    items: l.concepts.map((c) => ({ id: c.id, name: c.name, mastery: c.mastery[0]?.p ?? null })),
  }));
  const weakest = concepts
    .flatMap((l) => l.items)
    .filter((c) => c.mastery !== null && c.mastery < 0.8)
    .sort((a, b) => a.mastery! - b.mastery!)
    .map((c) => c.name);
  const sample = logs.length < PROFILE_MIN_ANSWERS;
  const stats: ProfileStats = sample
    ? computeProfile(sampleLogs(new Date(), tzOffsetMin), { tzOffsetMin, usage: SAMPLE_USAGE, weakest })
    : computeProfile(
        logs.map(({ card, ...l }) => ({ ...l, heading: card.heading })),
        { tzOffsetMin, usage: { read: user.readCount, listen: user.listenCount }, weakest }
      );
  return { sample, answers: logs.length, stats, concepts };
}

/** Everything the Learning profile page shows except the portrait (which may call the AI). */
export async function getInsights(userId: string, tzOffsetMin: number): Promise<LearningInsights> {
  const { sample, answers, stats, concepts } = await loadProfileStats(userId, tzOffsetMin);
  return { sample, answersNeeded: Math.max(0, PROFILE_MIN_ANSWERS - answers), stats, concepts };
}
