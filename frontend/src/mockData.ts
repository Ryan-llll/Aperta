// Builds the two demo study sets for demo mode (VITE_MOCK=1).
// It reuses the backend's demo files and pure algorithm files, so demo mode
// shows exactly what `npm run seed` puts in the database.
import biology from "../../backend/prisma/demo/biology.json";
import { type DemoSet, replayCard, replayMastery } from "../../backend/prisma/demo/history";
import linearAlgebra from "../../backend/prisma/demo/linear-algebra.json";
import { buildGraph } from "../../backend/src/learning/graph";
import type { Sm2State } from "../../backend/src/learning/sm2";
import { groundCard, groundName } from "../../backend/src/pipeline/phrase";
import type { CardView, ConceptView, Digest, LectureDetail } from "./schemas";

// SM-2 state of every demo card, kept outside the card views.
export const cardStates = new Map<string, Sm2State>();

// The demo concepts with their teaching order, importance and matched phrase.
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

// The demo cards, with schedules replayed from the demo answer history.
function buildCards(id: string, set: DemoSet, digest: Digest, concepts: ConceptView[]): CardView[] {
  return digest.cards.map((c, i) => {
    const { state } = replayCard(set.history[c.heading] ?? [], new Date());
    const cardId = `${id}-card-${i}`;
    cardStates.set(cardId, state);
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
      dueAt: state.dueAt.toISOString(),
    };
  });
}

// Fills in each concept's mastery by replaying the demo answers through BKT.
function addMastery(set: DemoSet, concepts: ConceptView[], cards: CardView[]) {
  const mastery = replayMastery(cards.map((c) => ({ concept: c.conceptId, ratings: set.history[c.heading] ?? [] })));
  concepts.forEach((c) => (c.mastery = mastery.get(c.id) ?? null));
}

// One full demo study set.
function buildSet(id: string, set: DemoSet): LectureDetail {
  const digest = set.digest as Digest;
  const terms = digest.terms.map((t) => ({ ...t, phrase: groundName(t.term, set.chunks[t.sourceIdx].text) ?? t.term }));
  const concepts = buildConcepts(id, set, digest);
  const cards = buildCards(id, set, digest, concepts);
  addMastery(set, concepts, cards);
  // The id of the concept with this name.
  const idOf = (name: string) => concepts.find((c) => c.name === name)!.id;
  return {
    id,
    filename: set.filename,
    title: digest.title,
    status: "READY",
    stage: "READY",
    error: null,
    isDemo: true,
    cardCount: cards.length,
    conceptCount: concepts.length,
    digest: { ...digest, terms },
    chunks: set.chunks,
    cards,
    concepts,
    links: digest.links.map((l) => ({ from: idOf(l.from), to: idOf(l.to) })),
  };
}

export const demoSets: LectureDetail[] = [buildSet("demo-biology", biology), buildSet("demo-linear-algebra", linearAlgebra)];
