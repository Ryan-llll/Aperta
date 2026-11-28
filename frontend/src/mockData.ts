// Builds the demo study sets for demo mode (VITE_MOCK=1) from the backend's demo files,
// with the backend's own pure algorithm files, so demo mode matches `npm run seed` exactly.
import biology from "../../backend/prisma/demo/biology.json";
import economics from "../../backend/prisma/demo/economics.json";
import { type DemoSet, demoAnswer, replayCard, replayMastery, retimeAnswers } from "../../backend/prisma/demo/history";
import linearAlgebra from "../../backend/prisma/demo/linear-algebra.json";
import { buildGraph } from "../../backend/src/learning/graph";
import type { Sm2State } from "../../backend/src/learning/sm2";
import { classifySpeed } from "../../backend/src/learning/timing";
import { groundCard, groundName } from "../../backend/src/pipeline/phrase";
import type { CardView, ConceptView, Digest, LectureDetail } from "./schemas";

/** SM-2 state of every demo card, kept beside the card views. */
export const cardStates = new Map<string, Sm2State>();

/** The demo answer log (newest last), built from the same replayed history as the seed script. */
export interface MockLog {
  at: Date;
  cardId: string;
  lectureId: string;
  rating: number;
  armKey: string;
  ms: number;
  speed: "fast" | "normal" | "slow";
  reasonKind: string;
  reasonDetail: string | null;
  intervalDays: number;
  masteryFrom: number | null;
  masteryTo: number | null;
}
export const mockLogs: MockLog[] = [];

function buildConcepts(id: string, set: DemoSet, digest: Digest): ConceptView[] {
  const graph = buildGraph(digest.concepts.map((c) => c.name), digest.links);
  return digest.concepts.map((c, i) => ({
    id: `${id}-concept-${i}`,
    name: c.name,
    definition: c.definition,
    sourceIdx: c.sourceIdx,
    phrase: groundName(c.name, set.chunks[c.sourceIdx].text) ?? c.name,
    importance: graph.importance.get(c.name) ?? 0,
    order: graph.order.indexOf(c.name),
    layer: graph.layer.get(c.name) ?? 0,
    mastery: null,
  }));
}

function buildSet(id: string, set: DemoSet, daysOld: number, setIndex: number): LectureDetail {
  const digest = set.digest as Digest;
  const now = new Date();
  const concepts = buildConcepts(id, set, digest);
  const replayed = digest.cards.map((c) => replayCard(set.history[c.heading], now));
  retimeAnswers(replayed.flatMap((r) => r.reviews), now, setIndex);
  const cards: CardView[] = digest.cards.map((c, i) => {
    const cardId = `${id}-card-${i}`;
    cardStates.set(cardId, replayed[i].state);
    return {
      id: cardId,
      conceptId: concepts.find((x) => x.name === c.concept)?.id ?? null,
      heading: c.heading,
      bullets: c.bullets,
      question: c.question,
      answer: c.answer,
      sourceIdx: c.sourceIdx,
      phrase: groundCard(`${c.answer} ${c.heading}`, set.chunks[c.sourceIdx].text) ?? "",
      reviewFirst: null,
      dueAt: replayed[i].state.dueAt.toISOString(),
    };
  });
  const mastery = replayMastery(cards.map((c, i) => ({ concept: c.conceptId, reviews: replayed[i].reviews })));
  // Same order, formats and times as the seed script.
  const answers = replayed.flatMap((r, i) => r.reviews.map((rev) => ({ rev, card: cards[i] }))).sort((a, b) => a.rev.at.getTime() - b.rev.at.getTime());
  const first = answers[0]?.rev.at.getTime() ?? 0;
  const span = Math.max((answers.at(-1)?.rev.at.getTime() ?? 0) - first, 1);
  answers.forEach(({ rev, card }, n) => {
    const { armKey, ms } = demoAnswer(n, (rev.at.getTime() - first) / span, rev.rating);
    mockLogs.push({ at: rev.at, cardId: card.id, lectureId: id, rating: rev.rating, armKey, ms, speed: classifySpeed(ms, 7000), reasonKind: rev.reasonKind, reasonDetail: null, intervalDays: rev.intervalDays, masteryFrom: rev.masteryFrom ?? null, masteryTo: rev.masteryTo ?? null });
  });
  concepts.forEach((c) => (c.mastery = mastery.get(c.id) ?? null));
  const idOf = (name: string) => concepts.find((c) => c.name === name)!.id;
  return {
    id,
    createdAt: new Date(now.getTime() - daysOld * 86_400_000).toISOString(),
    filename: set.filename,
    title: digest.title,
    status: "READY",
    stage: "READY",
    error: null,
    isDemo: true,
    cardCount: cards.length,
    conceptCount: concepts.length,
    dueCount: 0,
    digest: { ...digest, terms: digest.terms.map((t) => ({ ...t, phrase: groundName(t.term, set.chunks[t.sourceIdx].text) ?? t.term })) },
    chunks: set.chunks,
    cards,
    concepts,
    links: digest.links.map((l) => ({ from: idOf(l.from), to: idOf(l.to) })),
  };
}

export const demoSets: LectureDetail[] = [
  buildSet("demo-economics", economics, 2, 0),
  buildSet("demo-linear-algebra", linearAlgebra, 9, 1),
  buildSet("demo-biology", biology, 16, 2),
];
