import { Router } from "express";
import { z } from "zod";
import { prisma } from "../data/db.js";
import { toCardView, toConceptView, toSummary } from "../data/serializers.js";
import { copyFromCache, PROMPT_VERSION, runPipeline } from "../pipeline/run.js";
import { uploadMiddleware, validateUploadedFile } from "../pipeline/upload.js";
import { type AuthedRequest, currentUser, requireAuth } from "../security/authenticate.js";
import { HttpError, notFound } from "../security/httpErrors.js";
import { uploadLimiter } from "../security/rateLimits.js";
import { parseInput } from "../security/validate.js";
import type { Digest, LectureDetail } from "../schemas.js";

export const lecturesRouter = Router();
lecturesRouter.use(requireAuth);

const IdParams = z.object({ id: z.string().min(1).max(64) });

/** Card, concept and due counts for many lectures at once (three grouped queries, not N). */
async function countsFor(userId: string, lectureIds: string[]) {
  const now = new Date();
  const [cards, concepts, due] = await Promise.all([
    prisma.card.groupBy({ by: ["lectureId"], where: { userId, lectureId: { in: lectureIds } }, _count: true }),
    prisma.concept.groupBy({ by: ["lectureId"], where: { lectureId: { in: lectureIds } }, _count: true }),
    prisma.card.groupBy({
      by: ["lectureId"],
      where: { userId, lectureId: { in: lectureIds }, OR: [{ dueAt: { lte: now } }, { reviewFirst: { not: null } }] },
      _count: true,
    }),
  ]);
  const get = (rows: Array<{ lectureId: string; _count: number }>, id: string) => rows.find((r) => r.lectureId === id)?._count ?? 0;
  return (id: string) => ({ cards: get(cards, id), concepts: get(concepts, id), due: get(due, id) });
}

/**
 * Upload. We validate the file, create the lecture row, start the pipeline in the background
 * (same process, no queue) and answer 202 at once. The client then polls GET /:id.
 * The file only ever lives in memory; it is never written to disk or the database.
 */
lecturesRouter.post("/", uploadLimiter, uploadMiddleware.single("file"), async (req: AuthedRequest, res) => {
  const user = currentUser(req);
  if (!req.file) throw new HttpError(400, "Please choose a file.");
  const check = validateUploadedFile(req.file.originalname, req.file.buffer);
  if (!check.ok) throw new HttpError(400, check.error);
  const lecture = await prisma.lecture.create({
    data: {
      userId: user.id,
      fileHash: check.sha256,
      filename: req.file.originalname.slice(0, 200),
      status: "PROCESSING",
      stage: "READING",
      promptVersion: PROMPT_VERSION,
    },
  });
  const copied = await copyFromCache(lecture.id, user.id, check.sha256);
  if (!copied) void runPipeline(lecture.id, user.id, req.file.buffer, check.ext);
  res.status(202).json({ id: lecture.id });
});

/** All of this student's study sets, newest first. */
lecturesRouter.get("/", async (req: AuthedRequest, res) => {
  const user = currentUser(req);
  const lectures = await prisma.lecture.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" } });
  const counts = await countsFor(user.id, lectures.map((l) => l.id));
  res.json({ lectures: lectures.map((l) => toSummary(l, counts(l.id))) });
});

/** One study set with everything the study screens need. Also polled while it is building. */
lecturesRouter.get("/:id", async (req: AuthedRequest, res) => {
  const user = currentUser(req);
  const { id } = parseInput(IdParams, req.params);
  const lecture = await prisma.lecture.findFirst({
    where: { id, userId: user.id },
    include: {
      chunks: { orderBy: { idx: "asc" } },
      cards: { where: { userId: user.id }, orderBy: { id: "asc" } },
      concepts: { orderBy: { order: "asc" } },
      links: true,
    },
  });
  if (!lecture) throw notFound("Study set not found.");
  const rows = await prisma.mastery.findMany({ where: { userId: user.id, concept: { lectureId: lecture.id } } });
  const mastery = new Map(rows.map((m) => [m.conceptId, m.p]));
  const now = Date.now();
  const due = lecture.cards.filter((c) => c.reviewFirst || c.dueAt.getTime() <= now).length;
  const detail: LectureDetail = {
    ...toSummary(lecture, { cards: lecture.cards.length, concepts: lecture.concepts.length, due }),
    digest: lecture.digestJson as Digest | null,
    chunks: lecture.chunks.map(({ idx, label, text }) => ({ idx, label, text })),
    cards: lecture.cards.map(toCardView),
    concepts: lecture.concepts.map((c) => toConceptView(c, mastery)),
    links: lecture.links.map((l) => ({ from: l.fromId, to: l.toId })),
  };
  res.json({ lecture: detail });
});

/** Deletes one study set and everything in it (cascade). */
lecturesRouter.delete("/:id", async (req: AuthedRequest, res) => {
  const user = currentUser(req);
  const { id } = parseInput(IdParams, req.params);
  const deleted = await prisma.lecture.deleteMany({ where: { id, userId: user.id } });
  if (deleted.count === 0) throw notFound("Study set not found.");
  res.status(204).end();
});
