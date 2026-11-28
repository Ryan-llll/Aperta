import { describe, expect, it } from "vitest";
import { bestArm, betaSample, chooseArm, initialArmsForPrefs, type Rng, updateArm } from "../learning/bandit.js";
import { scheduleCard } from "../learning/sm2.js";

// Small repeatable random number generator (Mulberry32), so tests give the same result every run.
function seededRng(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("SM-2 scheduler", () => {
  const now = new Date("2026-11-27T12:00:00Z");

  it("grows intervals 1 -> 6 -> 6 * ease on Good answers", () => {
    const r1 = scheduleCard({ intervalDays: 0, ease: 2.5, reps: 0, lapses: 0 }, 3, now);
    const r2 = scheduleCard(r1, 3, now);
    const r3 = scheduleCard(r2, 3, now);
    expect([r1.intervalDays, r2.intervalDays]).toEqual([1, 6]);
    expect(r3.intervalDays).toBe(Math.round(6 * r2.ease));
  });

  it("resets the card and counts a lapse on Again", () => {
    const res = scheduleCard({ intervalDays: 12, ease: 2.5, reps: 4, lapses: 1 }, 1, now);
    expect([res.reps, res.intervalDays, res.lapses]).toEqual([0, 1, 2]);
  });

  it("never lets ease drop below 1.3", () => {
    let state = { intervalDays: 1, ease: 1.35, reps: 1, lapses: 0 };
    for (let i = 0; i < 10; i++) state = scheduleCard(state, 1, now);
    expect(state.ease).toBe(1.3);
  });
});

describe("Thompson sampling bandit", () => {
  it("draws the same Beta sample for the same seed, always in [0, 1]", () => {
    const a = betaSample(3, 2, seededRng(42));
    expect(a).toBe(betaSample(3, 2, seededRng(42)));
    expect(a).toBeGreaterThanOrEqual(0);
    expect(a).toBeLessThanOrEqual(1);
  });

  it("nudges the starting guess from onboarding answers", () => {
    const arms = initialArmsForPrefs(["focus"]);
    // The starting alpha of one arm.
    const alpha = (key: string) => arms.find((a) => a.armKey === key)!.alpha;
    expect(alpha("minimal")).toBeGreaterThan(alpha("full"));
  });

  it("learns to prefer the format that keeps working", () => {
    const rng = seededRng(99);
    let arms = initialArmsForPrefs([]);
    for (let i = 0; i < 40; i++) {
      arms = arms.map((a) => updateArm(a, a.armKey === "recall_first" ? 1 : 0));
    }
    let picks = 0;
    for (let i = 0; i < 50; i++) if (chooseArm(arms, rng) === "recall_first") picks++;
    expect(picks).toBeGreaterThan(45);
    expect(bestArm(arms)).toBe("recall_first");
  });
});
