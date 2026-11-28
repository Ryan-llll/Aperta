// Response time turns "Got it" / "Not yet" into a full grade. Import-free (shared with demo mode).
//
// The student only answers "Got it" or "Not yet". How fast they recalled tells us how well they
// knew it. Speed is compared with the student's OWN typical time (median of recent correct
// answers), so slow readers are never punished for reading slowly.

export type Speed = "fast" | "normal" | "slow";
export type Outcome = "got" | "notyet";

export const DEFAULT_TYPICAL_MS = 8000;
export const MIN_REVIEWS_FOR_BASELINE = 5;
const FAST_RATIO = 0.7; // under 0.7x the typical time = fast
const SLOW_RATIO = 1.5; // over 1.5x the typical time = slow

/** Median of a list of numbers (0 for an empty list). */
export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** The student's typical answer time: median of recent correct answers, or 8 s until there are 5 of them. */
export function typicalMs(recentCorrectMs: number[]): number {
  const usable = recentCorrectMs.filter((ms) => ms > 300 && ms < 120_000);
  return usable.length >= MIN_REVIEWS_FOR_BASELINE ? median(usable) : DEFAULT_TYPICAL_MS;
}

/** Fast, normal or slow, compared with the student's typical time. */
export function classifySpeed(ms: number, typical: number): Speed {
  if (ms < typical * FAST_RATIO) return "fast";
  if (ms > typical * SLOW_RATIO) return "slow";
  return "normal";
}

/**
 * The grade fed to SM-2, the mastery model and the card-format learner:
 * Not yet = Again (1). Got it: fast = Easy (4), normal = Good (3), slow = Hard (2).
 */
export function gradeFromOutcome(outcome: Outcome, speed: Speed): 1 | 2 | 3 | 4 {
  if (outcome === "notyet") return 1;
  if (speed === "fast") return 4;
  if (speed === "slow") return 2;
  return 3;
}
