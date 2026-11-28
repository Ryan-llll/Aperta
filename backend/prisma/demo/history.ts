// Turns the demo answer history into card schedules and mastery values.
// Used by the seed script and by the frontend demo mode, so both show exactly the same thing.
// Import-free apart from the pure algorithm files.
import { BKT, updateMastery } from "../../src/learning/mastery.js";
import { type Rating, type Sm2State, scheduleCard } from "../../src/learning/sm2.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const DAYS_BETWEEN_ANSWERS = 3;

export interface DemoHistory {
  ratings: number[];
  daysAgo: number; // when the most recent answer was given
}

export interface DemoSet {
  filename: string;
  chunks: Array<{ idx: number; label: string; text: string }>;
  digest: unknown;
  history: Record<string, DemoHistory>;
}

export interface ReplayedReview {
  rating: Rating;
  at: Date;
  intervalDays: number; // SM-2 interval chosen after this answer
  reasonKind: "new" | "hard" | "due";
  masteryFrom?: number;
  masteryTo?: number;
}

/**
 * Replays a card's past answers through SM-2. Answers are 3 days apart and the last one was
 * `daysAgo` days ago, so due dates end up spread over the coming week like real use.
 */
export function replayCard(history: DemoHistory | undefined, now: Date) {
  let state: Sm2State & { dueAt: Date } = { intervalDays: 0, ease: 2.5, reps: 0, lapses: 0, dueAt: now };
  const ratings = history?.ratings ?? [];
  const reviews: ReplayedReview[] = ratings.map((r, i) => {
    const daysBack = (history?.daysAgo ?? 0) + (ratings.length - 1 - i) * DAYS_BETWEEN_ANSWERS;
    const at = new Date(now.getTime() - daysBack * DAY_MS - (i + 1) * 37 * 60 * 1000);
    const reasonKind = state.reps === 0 && state.lapses === 0 ? "new" : state.lapses > 0 ? "hard" : "due";
    state = scheduleCard(state, r as Rating, at);
    return { rating: r as Rating, at, intervalDays: state.intervalDays, reasonKind };
  });
  return { state, reviews };
}

/** Mastery per concept: every past answer on the concept's cards, oldest first, goes through BKT. */
export function replayMastery(cards: Array<{ concept: string | null; reviews: ReplayedReview[] }>) {
  const answers = cards
    .flatMap((c) => c.reviews.map((r) => ({ concept: c.concept, ...r })))
    .sort((a, b) => a.at.getTime() - b.at.getTime());
  const mastery = new Map<string, number>();
  for (const answer of answers) {
    if (!answer.concept) continue;
    const from = mastery.get(answer.concept) ?? BKT.init;
    const to = updateMastery(from, answer.rating >= 3);
    mastery.set(answer.concept, to);
    const original = cards.flatMap((c) => c.reviews).find((r) => r.at.getTime() === answer.at.getTime());
    if (original) Object.assign(original, { masteryFrom: from, masteryTo: to });
  }
  return mastery;
}

const MINUTE_MS = 60 * 1000;
const SECONDS_PER_CARD = 70;

/**
 * Gives the demo answers believable clock times: one short session per day, in the morning on
 * days that went well and in the evening on harder days, misses towards the end of a session
 * (attention fades). `setIndex` starts each study set a few minutes later, so one day reads as one session.
 * Changes `at` in place. Run it before replayMastery, which orders answers by time.
 */
export function retimeAnswers(reviews: ReplayedReview[], now: Date, setIndex: number) {
  const byDay = new Map<string, ReplayedReview[]>();
  for (const r of reviews) {
    const key = `${r.at.getFullYear()}-${r.at.getMonth()}-${r.at.getDate()}`;
    byDay.set(key, [...(byDay.get(key) ?? []), r]);
  }
  const overall = reviews.filter((r) => r.rating >= 3).length / Math.max(reviews.length, 1);
  for (const day of byDay.values()) {
    day.sort((a, b) => b.rating - a.rating || a.at.getTime() - b.at.getTime());
    const goodDay = day.filter((r) => r.rating >= 3).length / day.length >= overall;
    const start = new Date(day[0].at);
    start.setHours(goodDay ? 8 : 18, 10 + setIndex * 5, setIndex * 23, 0);
    // Today's session must end before "now".
    const latest = now.getTime() - 20 * MINUTE_MS - day.length * SECONDS_PER_CARD * 1000;
    let t = Math.min(start.getTime(), latest);
    for (const r of day) {
      r.at = new Date(t);
      t += SECONDS_PER_CARD * 1000 + ((r.at.getTime() / 1000) % 17) * 1000;
    }
  }
}

/**
 * Card format and answer time for the n-th demo answer (`progress`: 0 = first answer, 1 = latest).
 * Early on Aperta mostly shows full cards; question-first cards go better, so later it mostly
 * shows those, like the bandit would.
 */
export function demoAnswer(n: number, progress: number, rating: number) {
  const ok = rating >= 3;
  const armKey =
    progress < 0.4
      ? ok
        ? (["full", "recall_first", "full", "minimal"] as const)[n % 4]
        : (["full", "minimal"] as const)[n % 2]
      : ok
        ? (["recall_first", "recall_first", "full", "recall_first", "minimal"] as const)[n % 5]
        : (["full", "minimal", "recall_first"] as const)[n % 3];
  const ms = (armKey === "recall_first" ? 4200 : 6800) + ((n * 2371) % 4000) + (rating === 1 ? 5000 : 0);
  return { armKey, ms };
}
