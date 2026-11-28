// Pure helpers for picking and explaining the next card. No database, so they are easy to test.
// Kept import-free so the frontend demo mode can use them too.

export interface SchedulableCard {
  id: string;
  dueAt: Date;
  reps: number;
  lapses: number;
  reviewFirst: string | null;
  conceptOrder: number | null; // topological position of the card's concept
}

export type Reason =
  | { kind: "root"; missed: string; concept: string }
  | { kind: "new" | "hard" | "due" };

/**
 * Orders the cards that can be studied now:
 * 1. "Review first" cards (a weak prerequisite of something just missed),
 * 2. then the most overdue,
 * 3. ties broken by teaching order, so basics come before what builds on them.
 */
export function queueOrder<T extends SchedulableCard>(cards: T[], now: Date): T[] {
  return cards
    .filter((c) => c.reviewFirst !== null || c.dueAt.getTime() <= now.getTime())
    .sort(
      (a, b) =>
        Number(b.reviewFirst !== null) - Number(a.reviewFirst !== null) ||
        a.dueAt.getTime() - b.dueAt.getTime() ||
        (a.conceptOrder ?? Infinity) - (b.conceptOrder ?? Infinity)
    );
}

/** "Why this card?" as data. The frontend turns it into one sentence. */
export function whyThisCard(card: SchedulableCard, conceptName: string | null, heading: string): Reason {
  if (card.reviewFirst) return { kind: "root", missed: card.reviewFirst, concept: conceptName ?? heading };
  if (card.reps === 0 && card.lapses === 0) return { kind: "new" };
  if (card.lapses > 0) return { kind: "hard" };
  return { kind: "due" };
}
