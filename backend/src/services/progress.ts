import { prisma } from "../data/db.js";
import { MASTERED, WEAK } from "../learning/mastery.js";
import { masterySummary, weekSummary } from "../learning/summary.js";
import type { Progress } from "../schemas.js";

const DAY_MS = 86_400_000;

/**
 * Everything the Library, Progress page and sidebar need, in two queries:
 * 1. the student's ready sets with their concepts, mastery and card due dates;
 * 2. the last 7 days of answers.
 */
export async function getProgress(userId: string): Promise<Progress> {
  const now = new Date();
  const [lectures, logs] = await Promise.all([
    prisma.lecture.findMany({
      where: { userId, status: "READY" },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        filename: true,
        concepts: { select: { id: true, name: true, mastery: { where: { userId }, select: { p: true } } } },
        cards: { where: { userId }, select: { dueAt: true, reviewFirst: true, conceptId: true } },
      },
    }),
    prisma.reviewLog.findMany({ where: { userId, at: { gte: new Date(now.getTime() - 7 * DAY_MS) } }, select: { at: true, rating: true, ms: true, masteryFrom: true, masteryTo: true, card: { select: { conceptId: true } } } }),
  ]);

  const isDue = (c: { dueAt: Date; reviewFirst: string | null }) => c.reviewFirst !== null || c.dueAt <= now;
  const concepts = lectures.flatMap((l) =>
    l.concepts.map((c) => ({ ...c, p: c.mastery[0]?.p ?? null, lectureId: l.id, lectureTitle: l.title ?? l.filename }))
  );
  const weak = concepts.filter((c) => c.p !== null && c.p < WEAK).sort((a, b) => a.p! - b.p!);

  // Up next: a "review first" card anywhere wins, else the set with the most overdue card.
  const due = lectures.flatMap((l) => l.cards.filter(isDue).map((c) => ({ ...c, lecture: l })));
  due.sort((a, b) => Number(b.reviewFirst !== null) - Number(a.reviewFirst !== null) || a.dueAt.getTime() - b.dueAt.getTime());
  const first = due[0];

  return {
    dueToday: due.length,
    mastered: concepts.filter((c) => c.p !== null && c.p >= MASTERED).length,
    weak: weak.slice(0, 8).map((c) => ({ conceptId: c.id, name: c.name, lectureId: c.lectureId, lectureTitle: c.lectureTitle, mastery: c.p! })),
    upNext: first
      ? { lectureId: first.lecture.id, title: first.lecture.title ?? first.lecture.filename, concept: concepts.find((c) => c.id === first.conceptId)?.name ?? null }
      : null,
    sets: lectures.map((l) => {
      const values = l.concepts.map((c) => c.mastery[0]?.p ?? null);
      const weakest = weak.find((c) => c.lectureId === l.id);
      return { lectureId: l.id, title: l.title ?? l.filename, ...masterySummary(values, MASTERED), due: l.cards.filter(isDue).length, topWeak: weakest?.name ?? null };
    }),
    week: weekSummary(logs, now),
  };
}
