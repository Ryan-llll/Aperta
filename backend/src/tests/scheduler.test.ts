import { describe, expect, it } from "vitest";
import { masterySummary, weekSummary } from "../learning/summary.js";
import { computeProfile, portraitTemplate, sampleLogs, sessionsOf, timeSlot } from "../learning/profile.js";
import { queueOrder, whyThisCard } from "../learning/scheduler.js";
import { onlyKnownNumbers, portraitFacts, writePortrait } from "../services/portrait.js";
import { classifySpeed, gradeFromOutcome, median, typicalMs } from "../learning/timing.js";

const now = new Date("2026-11-28T12:00:00");
const ago = (h: number) => new Date(now.getTime() - h * 3_600_000);
const card = (id: string, extra: Partial<Parameters<typeof whyThisCard>[0]> = {}) => ({
  id,
  dueAt: ago(1),
  reps: 1,
  lapses: 0,
  reviewFirst: null,
  conceptOrder: 0,
  ...extra,
});

describe("Scheduler queue", () => {
  it("puts review-first cards before everything, then the most overdue", () => {
    const queue = queueOrder(
      [card("late", { dueAt: ago(48) }), card("boost", { reviewFirst: "Eigenvector", dueAt: new Date(now.getTime() + 86_400_000) }), card("recent", { dueAt: ago(2) })],
      now
    );
    expect(queue.map((c) => c.id)).toEqual(["boost", "late", "recent"]);
  });

  it("leaves out cards that are not due yet", () => {
    expect(queueOrder([card("future", { dueAt: new Date(now.getTime() + 1000) })], now)).toEqual([]);
  });

  it("breaks ties by teaching order, so basics come first", () => {
    const same = ago(5);
    const queue = queueOrder([card("advanced", { dueAt: same, conceptOrder: 4 }), card("basic", { dueAt: same, conceptOrder: 1 })], now);
    expect(queue[0].id).toBe("basic");
  });
});

describe("Why this card?", () => {
  it("explains a root-cause review", () => {
    expect(whyThisCard(card("a", { reviewFirst: "Eigenvector" }), "Matrix", "h")).toEqual({ kind: "root", missed: "Eigenvector", concept: "Matrix" });
  });
  it("calls an untouched card new, a lapsed card hard, otherwise due", () => {
    expect(whyThisCard(card("a", { reps: 0 }), null, "h").kind).toBe("new");
    expect(whyThisCard(card("a", { lapses: 2 }), null, "h").kind).toBe("hard");
    expect(whyThisCard(card("a"), null, "h").kind).toBe("due");
  });
});

describe("Mastery summary", () => {
  it("summarises mastery, counting unpracticed concepts as 0 in the average", () => {
    expect(masterySummary([0.9, 0.3, null, null])).toEqual({ concepts: 4, practiced: 2, mastered: 1, average: 0.3 });
  });
});


describe("Response time in the scheduler", () => {
  it("uses the student's own median time once there is enough data", () => {
    expect(median([1, 9, 3])).toBe(3);
    expect(median([1, 2, 3, 4])).toBe(2.5);
    expect(typicalMs([2000, 2500])).toBe(8000); // too little data: default
    expect(typicalMs([2000, 2400, 2600, 3000, 3200, 50])).toBe(2600); // ignores impossible 50 ms
  });

  it("classifies speed relative to the typical time", () => {
    expect(classifySpeed(2000, 6000)).toBe("fast");
    expect(classifySpeed(6000, 6000)).toBe("normal");
    expect(classifySpeed(11000, 6000)).toBe("slow");
  });

  it("grades Got it / Not yet by speed", () => {
    expect(gradeFromOutcome("notyet", "fast")).toBe(1);
    expect(gradeFromOutcome("got", "fast")).toBe(4);
    expect(gradeFromOutcome("got", "normal")).toBe(3);
    expect(gradeFromOutcome("got", "slow")).toBe(2);
  });
});

describe("Learning profile", () => {
  const opts = { tzOffsetMin: 0, usage: { read: 2, listen: 7 }, weakest: ["Eigenvector", "Matrix", "Basis", "Vector"] };
  const stats = computeProfile(sampleLogs(now, 0), opts);

  it("finds the best format, time of day and session length from the answers alone", () => {
    expect(stats.bestFormat?.armKey).toBe("recall_first");
    expect(stats.bestTime?.slot).toBe("morning");
    expect(stats.session?.minutes).toBeGreaterThanOrEqual(4);
    expect(stats.session?.minutes).toBeLessThanOrEqual(12);
    expect(stats.weakest).toEqual(["Eigenvector", "Matrix", "Basis"]);
  });

  it("lists at most three changes, newest first, including the format switch", () => {
    expect(stats.changes.length).toBeLessThanOrEqual(3);
    expect(stats.changes.some((c) => c.text === "Switched to question-first cards")).toBe(true);
    const times = stats.changes.map((c) => Date.parse(c.at));
    expect([...times].sort((a, b) => b - a)).toEqual(times);
  });

  it("uses the student's time zone and splits sessions at 30-minute pauses", () => {
    expect(timeSlot(new Date("2026-11-28T06:00:00Z"), 0)).toBe("morning");
    expect(timeSlot(new Date("2026-11-28T06:00:00Z"), 480)).toBe("night"); // UTC-8: 22:00
    const at = (m: number) => ({ at: new Date(now.getTime() + m * 60_000), armKey: "full", rating: 3, ms: 5000, speed: null, reasonKind: null, reasonDetail: null });
    expect(sessionsOf([at(0), at(5), at(50), at(52)]).map((s) => s.length)).toEqual([2, 2]);
  });

  it("says nothing about a format or time it has too little data for", () => {
    const few = computeProfile(sampleLogs(now, 0).slice(0, 8), opts);
    expect(few.bestTime).toBeNull();
    expect(few.session).toBeNull();
    expect(portraitTemplate(few)).toHaveLength(3);
  });

  it("rejects AI wording that adds a number, and falls back to plain sentences", async () => {
    const facts = portraitFacts(stats);
    expect(onlyKnownNumbers([`You got ${stats.bestFormat!.correct} of ${stats.bestFormat!.answers} right.`], facts)).toBe(true);
    expect(onlyKnownNumbers(["You study 97 hours a week."], facts)).toBe(false);
    const liar = { generateJson: async () => JSON.stringify({ sentences: ["You study 97 hours a week.", "Second one here.", "Third one here."] }) };
    expect(await writePortrait(stats, liar)).toEqual({ sentences: portraitTemplate(stats), ai: false });
    const honest = { generateJson: async () => JSON.stringify({ sentences: ["Question-first cards suit you.", "Mornings are your best time.", "Eigenvector needs the most work."] }) };
    expect((await writePortrait(stats, honest)).ai).toBe(true);
  });

  it("never sends what the student told us about themselves", () => {
    expect(JSON.stringify(portraitFacts(stats))).not.toMatch(/supportPrefs|"(focus|vision|reading|language)"/);
  });
});

describe("Your week", () => {
  it("counts answers per day and ideas that crossed the mastered line", () => {
    const log = (h: number, from: number, to: number, conceptId: string | null) => ({ at: ago(h), rating: 3, ms: 4000, masteryFrom: from, masteryTo: to, card: { conceptId } });
    const week = weekSummary([log(1, 0.7, 0.85, "a"), log(2, 0.75, 0.9, "a"), log(30, 0.4, 0.6, "b"), log(50, 0.79, 0.81, "c")], now);
    expect(week.days).toHaveLength(7);
    expect(week.reviewed).toBe(4);
    expect(week.mastered).toBe(2);
  });
});
