import { prisma } from "../data/db.js";
import { buildGraph } from "../learning/graph.js";
import type { CardDraft, Chunk, ConceptDraft, Digest } from "../schemas.js";

type Graph = ReturnType<typeof buildGraph>;

// Concept rows, with teaching order, importance and drawing layer from the graph.
function conceptRows(lectureId: string, concepts: ConceptDraft[], graph: Graph) {
  return concepts.map((c) => ({
    lectureId,
    name: c.name,
    definition: c.definition,
    sourceIdx: c.sourceIdx,
    phrase: c.phrase ?? c.name,
    importance: graph.importance.get(c.name) ?? 0,
    order: graph.order.indexOf(c.name),
    layer: graph.layer.get(c.name) ?? 0,
  }));
}

// Card rows for one student, linked to their concept by name.
function cardRows(lectureId: string, userId: string, cards: CardDraft[], idOf: Map<string, string>) {
  return cards.map((c) => ({
    lectureId,
    userId,
    conceptId: (c.concept && idOf.get(c.concept)) || null,
    heading: c.heading,
    bullets: c.bullets,
    question: c.question,
    answer: c.answer,
    sourceIdx: c.sourceIdx,
    phrase: c.phrase ?? "",
  }));
}

// Saves a finished, grounded study set: chunks, concept graph, cards, and the digest.
// Used for fresh lectures, for cached copies, and by the demo seed.
export async function saveStudySet(lectureId: string, userId: string, digest: Digest, chunks: Chunk[]) {
  const concepts = digest.concepts.filter((c, i, all) => all.findIndex((x) => x.name === c.name) === i);
  const graph = buildGraph(concepts.map((c) => c.name), digest.links);
  await prisma.$transaction(async (tx) => {
    await tx.chunk.createMany({ data: chunks.map((c) => ({ ...c, lectureId })) });
    const rows = await tx.concept.createManyAndReturn({ data: conceptRows(lectureId, concepts, graph) });
    const idOf = new Map(rows.map((r) => [r.name, r.id]));
    const links = graph.edges.map((e) => ({ lectureId, fromId: idOf.get(e.from)!, toId: idOf.get(e.to)! }));
    await tx.link.createMany({ data: links, skipDuplicates: true });
    await tx.card.createMany({ data: cardRows(lectureId, userId, digest.cards, idOf) });
    await tx.lecture.update({
      where: { id: lectureId },
      data: { status: "READY", stage: "READY", title: digest.title, digestJson: digest },
    });
  });
}
