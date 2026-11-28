// Bayesian Knowledge Tracing: the chance a student has mastered a concept.
// Fixed parameters. This file has no imports so the frontend demo mode can use it too.
export const BKT = { init: 0.3, learn: 0.2, slip: 0.1, guess: 0.2 };

// Below WEAK a concept needs work. From MASTERED up it counts as mastered.
export const WEAK = 0.5;
export const MASTERED = 0.8;

// Updates mastery after one answer.
// Step 1 (Bayes): how likely is mastery, given this answer?
// Step 2 (learning): practice itself gives a chance to learn.
export function updateMastery(p: number, correct: boolean): number {
  const { slip, guess, learn } = BKT;
  const posterior = correct
    ? (p * (1 - slip)) / (p * (1 - slip) + (1 - p) * guess)
    : (p * slip) / (p * slip + (1 - p) * (1 - guess));
  return posterior + (1 - posterior) * learn;
}

// After a miss: among the concept's prerequisites, picks the weakest one under 0.5.
// A prerequisite never practiced counts as the starting value (0.3).
export function pickRootCause(prerequisites: string[], mastery: Map<string, number>): string | null {
  let weakest: string | null = null;
  let lowest = WEAK;
  for (const id of prerequisites) {
    const p = mastery.get(id) ?? BKT.init;
    if (p < lowest) {
      weakest = id;
      lowest = p;
    }
  }
  return weakest;
}
