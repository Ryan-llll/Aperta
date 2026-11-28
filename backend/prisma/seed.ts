import "dotenv/config";
import { prisma } from "../src/db.js";
import { hashPassword } from "../src/auth/passwords.js";
import { groundDigest } from "../src/pipeline/ground.js";
import { PROMPT_VERSION } from "../src/pipeline/run.js";
import { saveStudySet } from "../src/pipeline/save.js";
import { DigestSchema } from "../src/schemas.js";
import biology from "./demo/biology.json" with { type: "json" };
import linearAlgebra from "./demo/linear-algebra.json" with { type: "json" };
import { type DemoSet, replayCard, replayMastery } from "./demo/history.js";

const DEMO_EMAIL = "demo@aperta.app";
const DEMO_PASSWORD = "aperta-demo";

// Adds the past answers: card schedules (SM-2), review log and mastery (BKT).
async function seedHistory(userId: string, lectureId: string, set: DemoSet) {
  const cards = await prisma.card.findMany({ where: { lectureId } });
  const now = new Date();
  for (const card of cards) {
    const { state, reviews } = replayCard(set.history[card.heading] ?? [], now);
    await prisma.card.update({ where: { id: card.id }, data: state });
    await prisma.reviewLog.createMany({
      data: reviews.map((r) => ({ userId, cardId: card.id, rating: r.rating, armKey: "recall_first", ms: 7000, at: r.at })),
    });
  }
  const mastery = replayMastery(cards.map((c) => ({ concept: c.conceptId, ratings: set.history[c.heading] ?? [] })));
  await prisma.mastery.createMany({
    data: [...mastery].map(([conceptId, p]) => ({ userId, conceptId, p })),
  });
}

// Builds one demo study set through the real grounding and saving code.
async function seedSet(userId: string, set: DemoSet) {
  const lecture = await prisma.lecture.create({
    data: {
      userId,
      fileHash: `demo:${set.filename}`,
      filename: set.filename,
      status: "PROCESSING",
      stage: "CHECKING",
      promptVersion: PROMPT_VERSION,
      isDemo: true,
    },
  });
  const raw = DigestSchema.parse(set.digest);
  const { digest } = groundDigest(raw, set.chunks);
  if (digest.cards.length !== raw.cards.length || digest.concepts.length !== raw.concepts.length) {
    throw new Error(`Demo set ${set.filename} has items that do not match its slides.`);
  }
  await saveStudySet(lecture.id, userId, digest, set.chunks);
  await seedHistory(userId, lecture.id, set);
}

// Recreates the demo account from scratch, with two study sets and a learned card format.
async function main() {
  await prisma.user.deleteMany({ where: { email: DEMO_EMAIL } });
  const user = await prisma.user.create({
    data: {
      email: DEMO_EMAIL,
      passwordHash: await hashPassword(DEMO_PASSWORD),
      isGuest: false,
      supportPrefs: ["language", "reading"],
      onboarded: true,
    },
  });
  await seedSet(user.id, linearAlgebra);
  await seedSet(user.id, biology);
  await prisma.banditArm.createMany({
    data: [
      { userId: user.id, armKey: "full", alpha: 4, beta: 4 },
      { userId: user.id, armKey: "recall_first", alpha: 10, beta: 3 },
      { userId: user.id, armKey: "minimal", alpha: 3, beta: 4 },
    ],
  });
  console.log(`Demo account ready: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
