// Turns the demo answer history into card schedules and mastery values.
// Used by the seed script and by the frontend demo mode, so both show the same thing.
import { BKT, updateMastery } from "../../src/learning/mastery.js";
import { type Rating, type Sm2State, scheduleCard } from "../../src/learning/sm2.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const DAYS_BETWEEN_ANSWERS = 3;

export interface DemoSet {
  filename: string;
  chunks: Array<{ idx: number; label: string; text: string }>;
  digest: unknown;
  history: Record<string, number[]>;
}

// Replays a card's past answers through SM-2, one answer every 3 days, the last one 3 days ago.
export function replayCard(ratings: number[], now: Date) {
  let state: Sm2State & { dueAt: Date } = { intervalDays: 0, ease: 2.5, reps: 0, lapses: 0, dueAt: now };
  const reviews = ratings.map((rating, i) => {
    const at = new Date(now.getTime() - (ratings.length - i) * DAYS_BETWEEN_ANSWERS * DAY_MS);
    state = scheduleCard(state, rating as Rating, at);
    return { rating, at };
  });
  return { state, reviews };
}

// Mastery per concept: every past answer on the concept's cards goes through BKT.
export function replayMastery(cards: Array<{ concept: string | null; ratings: number[] }>) {
  const mastery = new Map<string, number>();
  for (const { concept, ratings } of cards) {
    if (!concept) continue;
    for (const rating of ratings) {
      mastery.set(concept, updateMastery(mastery.get(concept) ?? BKT.init, rating >= 3));
    }
  }
  return mastery;
}
