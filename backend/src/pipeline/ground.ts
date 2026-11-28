import type { Chunk, Digest } from "../schemas.js";
import { groundCard, groundName } from "./phrase.js";

export interface GroundingResult {
  digest: Digest;
  groundingPct: number;
}

// Keeps only items we can point to in the original slides, and records the matched phrase.
// Links survive only if both of their concepts survived.
export function groundDigest(digest: Digest, chunks: Chunk[]): GroundingResult {
  // The text of the slide with this index.
  const textOf = (idx: number) => chunks.find((c) => c.idx === idx)?.text ?? "";

  const terms = digest.terms.flatMap((t) => {
    const phrase = groundName(t.term, textOf(t.sourceIdx));
    return phrase ? [{ ...t, phrase }] : [];
  });
  const concepts = digest.concepts.flatMap((c) => {
    const phrase = groundName(c.name, textOf(c.sourceIdx));
    return phrase ? [{ ...c, phrase }] : [];
  });
  const kept = new Set(concepts.map((c) => c.name));
  const links = digest.links.filter((l) => kept.has(l.from) && kept.has(l.to) && l.from !== l.to);
  const cards = digest.cards.flatMap((c) => {
    const phrase = groundCard(`${c.answer} ${c.heading}`, textOf(c.sourceIdx));
    const concept = c.concept && kept.has(c.concept) ? c.concept : undefined;
    return phrase ? [{ ...c, concept, phrase }] : [];
  });

  const total = digest.terms.length + digest.concepts.length;
  const groundingPct = total === 0 ? 100 : Math.round(((terms.length + concepts.length) / total) * 100);
  return { digest: { ...digest, terms, concepts, links, cards }, groundingPct };
}
