// Day keys, mastery summaries and the week summary for Library and Progress.
// Pure (only the mastery constant), so the frontend demo mode uses the same code.
import { MASTERED } from "./mastery.js";
import type { Progress } from "../schemas.js";

/** Local calendar day as YYYY-MM-DD. */
export function dayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Summary of a set's mastery values (null = never practiced). */
export function masterySummary(values: Array<number | null>, masteredAt = 0.8) {
  const practiced = values.filter((v): v is number => v !== null);
  const average = values.length === 0 ? 0 : practiced.reduce((sum, v) => sum + v, 0) / values.length;
  return { concepts: values.length, practiced: practiced.length, mastered: practiced.filter((v) => v >= masteredAt).length, average };
}

export type WeekLog = { at: Date; rating: number; ms: number; masteryFrom: number | null; masteryTo: number | null; card: { conceptId: string | null } };

/** The last 7 days: answers per day, accuracy, average time, active days and ideas newly learned. No streaks. */
export function weekSummary(logs: WeekLog[], now: Date): Progress["week"] {
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - i));
    return { date: dayKey(d), reviewed: 0 };
  });
  for (const log of logs) {
    const day = days.find((d) => d.date === dayKey(log.at));
    if (day) day.reviewed++;
  }
  const avgMs = logs.length ? Math.round(logs.reduce((s, l) => s + l.ms, 0) / logs.length) : 0;
  // An idea counts as learned this week when one answer took it over the "mastered" line.
  const learned = new Set(logs.filter((l) => l.card.conceptId && (l.masteryFrom ?? 0) < MASTERED && (l.masteryTo ?? 0) >= MASTERED).map((l) => l.card.conceptId));
  return { reviewed: logs.length, correct: logs.filter((l) => l.rating >= 3).length, avgMs, activeDays: days.filter((d) => d.reviewed > 0).length, mastered: learned.size, days };
}

