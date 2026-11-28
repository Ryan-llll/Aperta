// SM-2 spaced repetition. No imports, so the frontend demo mode can use it too.

// 1 = Again, 2 = Hard, 3 = Good, 4 = Easy (same as ReviewRating in schemas.ts).
export type Rating = 1 | 2 | 3 | 4;

export interface Sm2State {
  intervalDays: number;
  ease: number;
  reps: number;
  lapses: number;
}

export interface Sm2Result extends Sm2State {
  dueAt: Date;
}

/**
 * Maps Aperta's 1..4 UI rating to SM-2's q scale (Again=2, Hard=3, Good=4, Easy=5).
 */
export function ratingToQuality(rating: Rating): number {
  switch (rating) {
    case 1:
      return 2; // Again
    case 2:
      return 3; // Hard
    case 3:
      return 4; // Good
    case 4:
      return 5; // Easy
  }
}

/**
 * Pure SM-2 spaced repetition update.
 * - On Again (q < 3): resets reps to 0, sets intervalDays to 1, increments lapses.
 * - On Hard/Good/Easy (q >= 3): increments reps, sets interval to 1 -> 6 -> round(prev * ease).
 * - Ease is clamped at >= 1.3 so cards never collapse to sub-day loops indefinitely.
 */
export function scheduleCard(state: Sm2State, rating: Rating, now: Date = new Date()): Sm2Result {
  const q = ratingToQuality(rating);
  let { intervalDays, ease, reps, lapses } = state;
  if (q < 3) {
    reps = 0;
    intervalDays = 1;
    lapses += 1;
  } else {
    reps += 1;
    if (reps === 1) intervalDays = 1;
    else if (reps === 2) intervalDays = 6;
    else intervalDays = Math.max(1, Math.round(intervalDays * ease));
  }
  const delta = 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02);
  ease = Math.max(1.3, Number((ease + delta).toFixed(4)));

  const dueAt = new Date(now.getTime() + intervalDays * 24 * 60 * 60 * 1000);
  return { intervalDays, ease, reps, lapses, dueAt };
}
