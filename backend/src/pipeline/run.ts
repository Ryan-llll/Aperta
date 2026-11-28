import { prisma } from "../db.js";
import type { Digest, LectureStage } from "../schemas.js";
import { generateDigest } from "./generate.js";
import { groundDigest } from "./ground.js";
import { parseDocumentToChunks } from "./parse.js";
import { saveStudySet } from "./save.js";
import type { AllowedExtension } from "./upload.js";

// Bump this when the prompt changes, so old cached results are not reused.
export const PROMPT_VERSION = "aperta-1";

// Records which step the lecture is on, so the Create page can show it.
function setStage(lectureId: string, stage: LectureStage) {
  return prisma.lecture.update({ where: { id: lectureId }, data: { stage } });
}

// The whole pipeline: read the file, ask the model, check against the slides, save.
// Runs in the background in the same process. On any error the lecture is marked FAILED
// with an honest message. Nothing fake is ever saved.
export async function runPipeline(lectureId: string, userId: string, file: Buffer, ext: AllowedExtension) {
  try {
    const chunks = await parseDocumentToChunks(file, ext);
    await setStage(lectureId, "UNDERSTANDING");
    const raw = await generateDigest(chunks);
    await setStage(lectureId, "CHECKING");
    const { digest } = groundDigest(raw, chunks);
    if (digest.cards.length === 0) throw new Error("We could not match any flashcards to your slides.");
    await saveStudySet(lectureId, userId, digest, chunks);
  } catch (err) {
    const error = err instanceof Error ? err.message : "Something went wrong while building.";
    console.error(`Lecture ${lectureId} failed:`, error);
    await prisma.lecture.update({ where: { id: lectureId }, data: { status: "FAILED", error } });
  }
}

// If someone already built this exact file with the same prompt, copy that result.
// Returns true when a copy was made, so the model does not need to be called.
export async function copyFromCache(lectureId: string, userId: string, fileHash: string): Promise<boolean> {
  const cached = await prisma.lecture.findFirst({
    where: { fileHash, promptVersion: PROMPT_VERSION, status: "READY", isDemo: false },
    include: { chunks: { orderBy: { idx: "asc" } } },
  });
  if (!cached?.digestJson) return false;
  const chunks = cached.chunks.map(({ idx, label, text }) => ({ idx, label, text }));
  await saveStudySet(lectureId, userId, cached.digestJson as Digest, chunks);
  return true;
}
