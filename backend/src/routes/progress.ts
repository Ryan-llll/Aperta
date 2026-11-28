import { prisma } from "../db.js";
import { MASTERED, WEAK } from "../learning/mastery.js";
import type { Progress } from "../schemas.js";

// The card the student should see next across all sets: "review first" cards win,
// then the most overdue card.
function findUpNext(userId: string) {
  return prisma.card.findFirst({
    where: { userId, OR: [{ reviewFirst: { not: null } }, { dueAt: { lte: new Date() } }] },
    orderBy: [{ reviewFirst: { sort: "asc", nulls: "last" } }, { dueAt: "asc" }],
    include: { lecture: true, concept: true },
  });
}

type MasteryRow = Awaited<ReturnType<typeof masteryRows>>[number];

// All of the student's mastery values, weakest first, with concept and lecture names.
function masteryRows(userId: string) {
  return prisma.mastery.findMany({
    where: { userId },
    orderBy: { p: "asc" },
    include: { concept: { include: { lecture: true } } },
  });
}

// One weak concept as the frontend sees it.
function toWeak(m: MasteryRow) {
  const lecture = m.concept.lecture;
  return { conceptId: m.conceptId, name: m.concept.name, lectureId: lecture.id, lectureTitle: lecture.title ?? lecture.filename };
}

// Summary for the Progress page, the Library and the sidebar badge.
export async function getProgress(userId: string): Promise<Progress> {
  const [dueToday, rows, next] = await Promise.all([
    prisma.card.count({ where: { userId, dueAt: { lte: new Date() } } }),
    masteryRows(userId),
    findUpNext(userId),
  ]);
  return {
    dueToday,
    mastered: rows.filter((m) => m.p >= MASTERED).length,
    weak: rows.filter((m) => m.p < WEAK).slice(0, 5).map(toWeak),
    upNext: next && {
      lectureId: next.lectureId,
      title: next.lecture.title ?? next.lecture.filename,
      concept: next.concept?.name ?? null,
    },
  };
}
