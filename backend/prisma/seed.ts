/**
 * Demo data: `npm run seed` (re)creates demo@aperta.app with three study sets, a review history,
 * mastery values and a learned card format, so every screen has something to show.
 * Each set goes through the real grounding and saving code, so the demo proves the pipeline too.
 */
import { prisma } from "../src/data/db.js";
import { groundDigest } from "../src/pipeline/ground.js";
import { PROMPT_VERSION } from "../src/pipeline/run.js";
import { saveStudySet } from "../src/pipeline/save.js";
import { DigestSchema } from "../src/schemas.js";
import { classifySpeed } from "../src/learning/timing.js";
import { hashPassword } from "../src/security/passwords.js";
import biology from "./demo/biology.json" with { type: "json" };
import economics from "./demo/economics.json" with { type: "json" };
import { type DemoSet, demoAnswer, replayCard, replayMastery, retimeAnswers } from "./demo/history.js";
import linearAlgebra from "./demo/linear-algebra.json" with { type: "json" };

export const DEMO_EMAIL = "demo@aperta.app";
export const DEMO_PASSWORD = "aperta-demo";

/** Writes the replayed history: SM-2 state per card, the review log and BKT mastery per concept. */
async function seedHistory(userId: string, lectureId: string, set: DemoSet, setIndex: number) {
  const cards = await prisma.card.findMany({ where: { lectureId } });
  const now = new Date();
  const replayed = cards.map((card) => ({ card, ...replayCard(set.history[card.heading], now) }));
  retimeAnswers(replayed.flatMap((r) => r.reviews), now, setIndex);
  // Mastery first: it also fills in the before/after values on every replayed answer.
  const mastery = replayMastery(replayed.map((r) => ({ concept: r.card.conceptId, reviews: r.reviews })));
  const answers = replayed.flatMap(({ card, reviews }) => reviews.map((r) => ({ card, r }))).sort((a, b) => a.r.at.getTime() - b.r.at.getTime());
  const first = answers[0]?.r.at.getTime() ?? 0;
  const span = Math.max((answers.at(-1)?.r.at.getTime() ?? 0) - first, 1);
  for (const { card, state } of replayed) await prisma.card.update({ where: { id: card.id }, data: state });
  await prisma.reviewLog.createMany({
    data: answers.map(({ card, r }, n) => {
      const { armKey, ms } = demoAnswer(n, (r.at.getTime() - first) / span, r.rating);
      return {
        userId,
        cardId: card.id,
        rating: r.rating,
        armKey,
        ms,
        at: r.at,
        speed: classifySpeed(ms, 7000),
        reasonKind: r.reasonKind,
        intervalDays: r.intervalDays,
        masteryFrom: r.masteryFrom ?? null,
        masteryTo: r.masteryTo ?? null,
      };
    }),
  });
  await prisma.mastery.createMany({ data: [...mastery].map(([conceptId, p]) => ({ userId, conceptId, p })) });
}

/** One demo set: create the lecture, ground the digest against its slides, save, add history. */
async function seedSet(userId: string, set: DemoSet, daysOld: number, setIndex: number) {
  const lecture = await prisma.lecture.create({
    data: {
      userId,
      fileHash: `demo:${set.filename}`,
      filename: set.filename,
      status: "PROCESSING",
      stage: "CHECKING",
      promptVersion: PROMPT_VERSION,
      isDemo: true,
      createdAt: new Date(Date.now() - daysOld * 86_400_000),
    },
  });
  const raw = DigestSchema.parse(set.digest);
  const { digest } = groundDigest(raw, set.chunks);
  const dropped = raw.cards.length - digest.cards.length + raw.concepts.length - digest.concepts.length + raw.terms.length - digest.terms.length;
  if (dropped > 0) throw new Error(`Demo set ${set.filename}: ${dropped} item(s) do not match the slides.`);
  await saveStudySet(lecture.id, userId, digest, set.chunks);
  await seedHistory(userId, lecture.id, set, setIndex);
}

async function main() {
  await prisma.user.deleteMany({ where: { email: DEMO_EMAIL } });
  const user = await prisma.user.create({
    data: { email: DEMO_EMAIL, passwordHash: await hashPassword(DEMO_PASSWORD), isGuest: false, supportPrefs: ["language"], onboarded: true, name: "Demo student" },
  });
  await seedSet(user.id, economics, 2, 0);
  await seedSet(user.id, linearAlgebra, 9, 1);
  await seedSet(user.id, biology, 16, 2);
  await prisma.banditArm.createMany({
    data: [
      { userId: user.id, armKey: "full", alpha: 5, beta: 5 },
      { userId: user.id, armKey: "recall_first", alpha: 14, beta: 4 },
      { userId: user.id, armKey: "minimal", alpha: 3, beta: 5 },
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
