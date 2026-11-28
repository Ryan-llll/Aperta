import PgBoss from "pg-boss";
import { prisma } from "../db.js";
import { logger } from "../auth/middleware.js";
import type { BridgeLangCode, Chunk } from "../schemas.js";
import { GeminiDigestGenerator } from "./digest.js";
import { groundDigest } from "./ground.js";
import { parseDocumentToChunks } from "./parse.js";
import type { AllowedExtension } from "./upload.js";

export const PROMPT_VERSION = "v2.0";

export interface ProcessLectureJobPayload {
  lectureId: string;
  userId: string;
  ext: AllowedExtension;
  bridgeLangs: BridgeLangCode[];
  fileBase64: string;
}

let bossInstance: PgBoss | null = null;

export async function processLectureJob(payload: ProcessLectureJobPayload): Promise<void> {
  const startMs = Date.now();
  const { lectureId, userId, ext, bridgeLangs, fileBase64 } = payload;

  try {
    await prisma.lecture.update({
      where: { id: lectureId },
      data: { status: "PARSING" },
    });

    const buffer = Buffer.from(fileBase64, "base64");
    const chunks: Chunk[] = await parseDocumentToChunks(buffer, ext);

    await prisma.chunk.createMany({
      data: chunks.map((c) => ({
        lectureId,
        idx: c.idx,
        label: c.label,
        text: c.text,
      })),
    });

    await prisma.lecture.update({
      where: { id: lectureId },
      data: { status: "GENERATING" },
    });

    const generator = new GeminiDigestGenerator();
    const { digest: rawDigest, metrics } = await generator.generate(chunks, bridgeLangs);

    await prisma.lecture.update({
      where: { id: lectureId },
      data: { status: "VALIDATING" },
    });

    const { digest, groundingPct } = groundDigest(rawDigest, chunks);

    await prisma.$transaction(async (tx) => {
      await tx.card.createMany({
        data: digest.cards.map((c) => ({
          lectureId,
          userId,
          heading: c.heading,
          bullets: c.bullets,
          question: c.question,
          answer: c.answer,
          sourceIdx: c.sourceIdx,
        })),
      });

      await tx.lecture.update({
        where: { id: lectureId },
        data: {
          status: "DONE",
          title: digest.title,
          digestJson: digest as object,
          groundingPct,
          tokensIn: metrics.tokensIn,
          tokensOut: metrics.tokensOut,
          ms: Date.now() - startMs,
        },
      });
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Processing failed";
    logger.error({ lectureId, err: message }, "Lecture processing failed");
    await prisma.lecture
      .update({
        where: { id: lectureId },
        data: {
          status: "FAILED",
          error: message,
          ms: Date.now() - startMs,
        },
      })
      .catch(() => {});
  }
}

export async function initWorkerQueue(): Promise<void> {
  if (process.env.ENABLE_PG_BOSS !== "1") {
    logger.info("pg-boss disabled (ENABLE_PG_BOSS != 1); using in-process async queue.");
    return;
  }

  const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!connectionString) {
    logger.warn("No DIRECT_URL or DATABASE_URL found; skipping pg-boss init.");
    return;
  }

  bossInstance = new PgBoss({ connectionString });
  await bossInstance.start();
  await bossInstance.createQueue("process-lecture");
  await bossInstance.work<ProcessLectureJobPayload>(
    "process-lecture",
    { batchSize: 1 },
    async (jobs) => {
      for (const job of jobs) {
        await processLectureJob(job.data);
      }
    }
  );
  logger.info("pg-boss worker started on process-lecture queue.");
}

export async function enqueueLectureJob(payload: ProcessLectureJobPayload): Promise<void> {
  if (bossInstance) {
    await bossInstance.send("process-lecture", payload, {
      singletonKey: payload.lectureId,
      retryLimit: 3,
      retryDelay: 5,
    });
    return;
  }

  // In-process async fallback when pg-boss is not enabled
  setImmediate(() => {
    void processLectureJob(payload);
  });
}
