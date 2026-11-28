import type { Card, Concept, Lecture } from "@prisma/client";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { prisma } from "../db.js";
import { type AuthedRequest, requireAuth } from "../auth/middleware.js";
import { copyFromCache, PROMPT_VERSION, runPipeline } from "../pipeline/run.js";
import { uploadMiddleware, validateUploadedFile } from "../pipeline/upload.js";
import type { CardView, ConceptView, Digest, LectureDetail, LectureSummary } from "../schemas.js";

export const lecturesRouter = Router();
lecturesRouter.use(requireAuth);

const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: { error: "That is a lot of uploads. Please wait a few minutes." },
});

type LectureWithCounts = Lecture & { _count: { cards: number; concepts: number } };

// The short version of a lecture, used in lists.
function toSummary(l: LectureWithCounts): LectureSummary {
  return {
    id: l.id,
    filename: l.filename,
    title: l.title,
    status: l.status as LectureSummary["status"],
    stage: l.stage as LectureSummary["stage"],
    error: l.error,
    isDemo: l.isDemo,
    cardCount: l._count.cards,
    conceptCount: l._count.concepts,
  };
}

// A card as the frontend sees it (no scheduling internals).
export function toCardView(c: Card): CardView {
  const { id, conceptId, heading, question, answer, sourceIdx, phrase, reviewFirst } = c;
  const bullets = c.bullets as string[];
  return { id, conceptId, heading, bullets, question, answer, sourceIdx, phrase, reviewFirst, dueAt: c.dueAt.toISOString() };
}

// A concept plus this student's mastery of it (null if never practiced).
function toConceptView(c: Concept, mastery: Map<string, number>): ConceptView {
  const { id, name, definition, sourceIdx, phrase, importance, order, layer } = c;
  return { id, name, definition, sourceIdx, phrase, importance, order, layer, mastery: mastery.get(c.id) ?? null };
}

const counts = { _count: { select: { cards: true, concepts: true } } };

// Upload a file. We save the lecture row, start the pipeline in the background, and reply at once.
lecturesRouter.post("/", uploadLimiter, uploadMiddleware.single("file"), async (req: AuthedRequest, res) => {
  const file = req.file;
  const check = file ? validateUploadedFile(file.originalname, file.buffer) : null;
  if (!file || !check?.ok) {
    res.status(400).json({ error: check && !check.ok ? check.error : "Please choose a file." });
    return;
  }
  const userId = req.user!.id;
  const lecture = await prisma.lecture.create({
    data: {
      userId,
      fileHash: check.sha256,
      filename: file.originalname,
      status: "PROCESSING",
      stage: "READING",
      promptVersion: PROMPT_VERSION,
    },
  });
  const copied = await copyFromCache(lecture.id, userId, check.sha256);
  if (!copied) void runPipeline(lecture.id, userId, file.buffer, check.ext);
  res.status(202).json({ id: lecture.id });
});

// All of this student's study sets, newest first.
lecturesRouter.get("/", async (req: AuthedRequest, res) => {
  const lectures = await prisma.lecture.findMany({
    where: { userId: req.user!.id },
    orderBy: { createdAt: "desc" },
    include: counts,
  });
  res.json({ lectures: lectures.map(toSummary) });
});

// Loads one lecture of this user with its chunks, cards, concepts and links.
function loadLecture(id: string, userId: string) {
  return prisma.lecture.findFirst({
    where: { id, userId },
    include: {
      ...counts,
      chunks: { orderBy: { idx: "asc" } },
      cards: { where: { userId }, orderBy: { id: "asc" } },
      concepts: { orderBy: { order: "asc" } },
      links: true,
    },
  });
}

// One study set with everything the study screens need. Also used to poll progress.
lecturesRouter.get("/:id", async (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const lecture = await loadLecture(String(req.params.id), userId);
  if (!lecture) {
    res.status(404).json({ error: "Study set not found." });
    return;
  }
  const rows = await prisma.mastery.findMany({ where: { userId, concept: { lectureId: lecture.id } } });
  const mastery = new Map(rows.map((m) => [m.conceptId, m.p]));
  const detail: LectureDetail = {
    ...toSummary(lecture),
    digest: lecture.digestJson as Digest | null,
    chunks: lecture.chunks.map(({ idx, label, text }) => ({ idx, label, text })),
    cards: lecture.cards.map(toCardView),
    concepts: lecture.concepts.map((c) => toConceptView(c, mastery)),
    links: lecture.links.map((l) => ({ from: l.fromId, to: l.toId })),
  };
  res.json({ lecture: detail });
});

// Deletes one study set and everything in it.
lecturesRouter.delete("/:id", async (req: AuthedRequest, res) => {
  const deleted = await prisma.lecture.deleteMany({ where: { id: String(req.params.id), userId: req.user!.id } });
  res.status(deleted.count === 0 ? 404 : 204).end();
});
