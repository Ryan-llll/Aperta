import type { Chunk, Digest, GlossaryTerm } from "../schemas.js";

/**
 * Normalizes text for grounding comparison:
 * lowercase, NFD decompose & strip diacritics, strip punctuation, collapse whitespace.
 */
export function normalizeForGrounding(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function termAppearsInChunk(term: string, chunkText: string): boolean {
  const normChunk = normalizeForGrounding(chunkText);
  const normTerm = normalizeForGrounding(term);
  if (!normTerm) return false;

  if (normChunk.includes(normTerm)) return true;

  // Also strip parenthetical abbreviations like "ATP (Adenosine Triphosphate)" -> check "atp"
  const baseTerm = normalizeForGrounding(term.replace(/\([^)]*\)/g, " "));
  if (baseTerm.length >= 2 && normChunk.includes(baseTerm)) return true;

  return false;
}

export interface GroundingResult {
  digest: Digest;
  groundingPct: number;
  droppedTerms: number;
}

/**
 * Verifies every glossary term cites valid chunk indices AND its term text
 * appears in at least one cited chunk. Drops ungrounded terms and reports
 * groundingPct = grounded / total before dropping.
 *
 * Known limitation: checks lexical presence in source, not semantic correctness
 * of the generated explanation.
 */
export function groundDigest(digest: Digest, chunks: Chunk[]): GroundingResult {
  const chunkMap = new Map<number, Chunk>(chunks.map((c) => [c.idx, c]));
  const totalTerms = digest.glossary.length;

  const groundedGlossary: GlossaryTerm[] = [];
  let droppedTerms = 0;

  for (const item of digest.glossary) {
    const validIdxs = item.sourceIdx.filter((idx) => chunkMap.has(idx));
    const isGrounded = validIdxs.some((idx) => {
      const chunk = chunkMap.get(idx);
      return chunk ? termAppearsInChunk(item.term, chunk.text) : false;
    });

    if (isGrounded) {
      groundedGlossary.push({
        ...item,
        sourceIdx: validIdxs,
      });
    } else {
      droppedTerms++;
    }
  }

  const groundingPct =
    totalTerms === 0
      ? 100
      : Number(((groundedGlossary.length / totalTerms) * 100).toFixed(1));

  // Clamp card sourceIdx to valid chunk indices (fallback to [chunks[0].idx] if all invalid)
  const fallbackIdx = chunks[0]?.idx ?? 0;
  const groundedCards = digest.cards.map((card) => {
    const validIdxs = card.sourceIdx.filter((idx) => chunkMap.has(idx));
    return {
      ...card,
      sourceIdx: validIdxs.length > 0 ? validIdxs : [fallbackIdx],
    };
  });

  return {
    digest: {
      ...digest,
      glossary: groundedGlossary,
      cards: groundedCards,
    },
    groundingPct,
    droppedTerms,
  };
}
