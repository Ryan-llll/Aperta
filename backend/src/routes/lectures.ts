import { Router } from "express";
import rateLimit from "express-rate-limit";
import { prisma } from "../db.js";
import { type AuthenticatedRequest, requireAuth } from "../auth/middleware.js";
import { type BridgeLangCode, BridgeLangCodeSchema } from "../schemas.js";
import { uploadMiddleware, validateUploadedFile } from "../pipeline/upload.js";
import { enqueueLectureJob, PROMPT_VERSION } from "../pipeline/worker.js";

export const lecturesRouter = Router();

lecturesRouter.use(requireAuth);

const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Upload rate limit reached. Please wait a few minutes." },
});

function serializeLectureSummary(l: {
  id: string;
  filename: string;
  title: string | null;
  status: string;
  error: string | null;
  groundingPct: number | null;
  tokensIn: number | null;
  tokensOut: number | null;
  ms: number | null;
  createdAt: Date;
}) {
  return {
    id: l.id,
    filename: l.filename,
    title: l.title,
    status: l.status,
    error: l.error,
    groundingPct: l.groundingPct,
    tokensIn: l.tokensIn,
    tokensOut: l.tokensOut,
    ms: l.ms,
    createdAt: l.createdAt.toISOString(),
  };
}

lecturesRouter.post(
  "/",
  uploadLimiter,
  uploadMiddleware.single("file"),
  async (req: AuthenticatedRequest, res, next) => {
    const startMs = Date.now();
    try {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: "No file uploaded." });
        return;
      }

      const validation = validateUploadedFile(file.originalname, file.buffer);
      if (!validation.ok) {
        res.status(400).json({ error: validation.error });
        return;
      }

      const userId = req.user!.id;
      const bridgeLangs = (req.user!.bridgeLangs ?? ["fr", "ary"])
        .map((c) => BridgeLangCodeSchema.safeParse(c))
        .filter((r): r is { success: true; data: BridgeLangCode } => r.success)
        .map((r) => r.data);
      const langKey = [...bridgeLangs].sort().join(",");

      // Cache lookup: reuse a DONE lecture with the same (fileHash, promptVersion, langKey)
      // and clone its digest, chunks, and cards into new user-scoped rows.
      const cached = await prisma.lecture.findFirst({
        where: {
          fileHash: validation.sha256,
          promptVersion: PROMPT_VERSION,
          langKey,
          status: "DONE",
        },
        include: {
          chunks: { orderBy: { idx: "asc" } },
          cards: true,
        },
      });

      if (cached && cached.digestJson) {
        const cloned = await prisma.$transaction(async (tx) => {
          const lec = await tx.lecture.create({
            data: {
              userId,
              fileHash: validation.sha256,
              filename: file.originalname,
              title: cached.title,
              status: "DONE",
              promptVersion: PROMPT_VERSION,
              langKey,
              digestJson: cached.digestJson as object,
              groundingPct: cached.groundingPct,
              tokensIn: 0,
              tokensOut: 0,
              ms: Date.now() - startMs,
            },
          });

          if (cached.chunks.length > 0) {
            await tx.chunk.createMany({
              data: cached.chunks.map((c) => ({
                lectureId: lec.id,
                idx: c.idx,
                label: c.label,
                text: c.text,
              })),
            });
          }

          if (cached.cards.length > 0) {
            await tx.card.createMany({
              data: cached.cards.map((c) => ({
                lectureId: lec.id,
                userId,
                heading: c.heading,
                bullets: c.bullets as object,
                question: c.question,
                answer: c.answer,
                sourceIdx: c.sourceIdx,
              })),
            });
          }

          return lec;
        });

        res.locals.cacheHit = true;
        res.status(201).json({
          id: cloned.id,
          status: cloned.status,
          cacheHit: true,
        });
        return;
      }

      const lecture = await prisma.lecture.create({
        data: {
          userId,
          fileHash: validation.sha256,
          filename: file.originalname,
          status: "QUEUED",
          promptVersion: PROMPT_VERSION,
          langKey,
        },
      });

      await enqueueLectureJob({
        lectureId: lecture.id,
        userId,
        ext: validation.ext,
        bridgeLangs,
        fileBase64: file.buffer.toString("base64"),
      });

      res.status(202).json({
        id: lecture.id,
        status: lecture.status,
        cacheHit: false,
      });
    } catch (err) {
      next(err);
    }
  }
);

lecturesRouter.get("/", async (req: AuthenticatedRequest, res, next) => {
  try {
    const lectures = await prisma.lecture.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: "desc" },
    });
    res.json({ lectures: lectures.map(serializeLectureSummary) });
  } catch (err) {
    next(err);
  }
});

lecturesRouter.get("/:id", async (req: AuthenticatedRequest, res, next) => {
  try {
    const lectureId = String(req.params.id);
    const lecture = await prisma.lecture.findFirst({
      where: { id: lectureId, userId: req.user!.id },
      include: {
        chunks: { orderBy: { idx: "asc" } },
        cards: { orderBy: { id: "asc" } },
      },
    });

    if (!lecture) {
      res.status(404).json({ error: "Lecture not found." });
      return;
    }

    res.json({
      lecture: {
        ...serializeLectureSummary(lecture),
        langKey: lecture.langKey,
        digest: lecture.digestJson,
        chunks: lecture.chunks.map((c) => ({
          idx: c.idx,
          label: c.label,
          text: c.text,
        })),
        cards: lecture.cards.map((c) => ({
          id: c.id,
          lectureId: c.lectureId,
          heading: c.heading,
          bullets: c.bullets as string[],
          question: c.question,
          answer: c.answer,
          sourceIdx: c.sourceIdx,
          dueAt: c.dueAt.toISOString(),
          intervalDays: c.intervalDays,
          ease: c.ease,
          reps: c.reps,
          lapses: c.lapses,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

lecturesRouter.delete("/:id", async (req: AuthenticatedRequest, res, next) => {
  try {
    const lectureId = String(req.params.id);
    const deleted = await prisma.lecture.deleteMany({
      where: { id: lectureId, userId: req.user!.id },
    });
    if (deleted.count === 0) {
      res.status(404).json({ error: "Lecture not found." });
      return;
    }
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

lecturesRouter.get("/:id/events", async (req: AuthenticatedRequest, res, next) => {
  try {
    const lectureId = String(req.params.id);
    const lecture = await prisma.lecture.findFirst({
      where: { id: lectureId, userId: req.user!.id },
    });
    if (!lecture) {
      res.status(404).json({ error: "Lecture not found." });
      return;
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    let lastStatus = "";
    let closed = false;

    const sendEvent = (data: object) => {
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    const poll = async () => {
      if (closed) return;
      const row = await prisma.lecture.findFirst({
        where: { id: lectureId, userId: req.user!.id },
        select: { status: true, error: true, title: true },
      });
      if (!row) {
        closed = true;
        res.end();
        return;
      }
      if (row.status !== lastStatus) {
        lastStatus = row.status;
        sendEvent(row);
      }
      if (row.status === "DONE" || row.status === "FAILED") {
        closed = true;
        clearInterval(timer);
        res.end();
      }
    };

    await poll();
    const timer = setInterval(() => {
      void poll();
    }, 1000);

    req.on("close", () => {
      closed = true;
      clearInterval(timer);
    });
  } catch (err) {
    next(err);
  }
});

lecturesRouter.get("/:id/chunks/:idx", async (req: AuthenticatedRequest, res, next) => {
  try {
    const idx = Number(req.params.idx);
    if (!Number.isInteger(idx) || idx < 0) {
      res.status(400).json({ error: "Invalid chunk index." });
      return;
    }

    const lectureId = String(req.params.id);
    const lecture = await prisma.lecture.findFirst({
      where: { id: lectureId, userId: req.user!.id },
      select: { id: true },
    });
    if (!lecture) {
      res.status(404).json({ error: "Lecture not found." });
      return;
    }

    const chunk = await prisma.chunk.findFirst({
      where: { lectureId: lecture.id, idx },
    });
    if (!chunk) {
      res.status(404).json({ error: "Chunk not found." });
      return;
    }

    res.json({ chunk: { idx: chunk.idx, label: chunk.label, text: chunk.text } });
  } catch (err) {
    next(err);
  }
});
