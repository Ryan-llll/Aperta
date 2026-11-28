import { describe, expect, it } from "vitest";
import {
  betaSample,
  chooseArm,
  initialArmsForPrefs,
  updateArm,
} from "../learning/bandit.js";
import { createSeededRng, runBanditSimulation } from "../learning/sim.js";
import { scheduleCard } from "../learning/sm2.js";

describe("SM-2 Scheduler", () => {
  const now = new Date("2026-11-27T12:00:00Z");

  it("progresses intervals 1 -> 6 -> round(6 * ease) on Good ratings", () => {
    const r1 = scheduleCard({ intervalDays: 0, ease: 2.5, reps: 0, lapses: 0 }, 3, now);
    expect(r1.reps).toBe(1);
    expect(r1.intervalDays).toBe(1);

    const r2 = scheduleCard(r1, 3, now);
    expect(r2.reps).toBe(2);
    expect(r2.intervalDays).toBe(6);

    const r3 = scheduleCard(r2, 3, now);
    expect(r3.reps).toBe(3);
    expect(r3.intervalDays).toBe(Math.round(6 * r2.ease));
  });

  it("resets reps and increments lapses on Again (rating = 1)", () => {
    const res = scheduleCard({ intervalDays: 12, ease: 2.5, reps: 4, lapses: 1 }, 1, now);
    expect(res.reps).toBe(0);
    expect(res.intervalDays).toBe(1);
    expect(res.lapses).toBe(2);
    expect(res.ease).toBeGreaterThanOrEqual(1.3);
  });

  it("never drops ease below 1.3", () => {
    let state = { intervalDays: 1, ease: 1.35, reps: 1, lapses: 0 };
    for (let i = 0; i < 10; i++) {
      state = scheduleCard(state, 1, now);
    }
    expect(state.ease).toBe(1.3);
  });
});

describe("Thompson Sampling Bandit", () => {
  it("samples Beta values in [0, 1] deterministically with a seeded RNG", () => {
    const rng1 = createSeededRng(42);
    const rng2 = createSeededRng(42);
    const s1 = betaSample(3, 2, rng1);
    const s2 = betaSample(3, 2, rng2);
    expect(s1).toBe(s2);
    expect(s1).toBeGreaterThanOrEqual(0);
    expect(s1).toBeLessThanOrEqual(1);
  });

  it("nudges priors based on support preferences", () => {
    const arms = initialArmsForPrefs(["focus"]);
    const minimal = arms.find((a) => a.armKey === "minimal")!;
    const full = arms.find((a) => a.armKey === "full")!;
    expect(minimal.alpha).toBeGreaterThan(full.alpha);
  });

  it("updates arm posteriors and favors the winning arm", () => {
    const rng = createSeededRng(99);
    let arms = initialArmsForPrefs([]);
    for (let i = 0; i < 40; i++) {
      arms = arms.map((a) =>
        a.armKey === "recall_first" ? updateArm(a, 1) : updateArm(a, 0)
      );
    }
    let recallCount = 0;
    for (let i = 0; i < 50; i++) {
      if (chooseArm(arms, rng) === "recall_first") recallCount++;
    }
    expect(recallCount).toBeGreaterThan(45);
  });

  it("runs simulation and Thompson achieves lower regret than fixed and random", () => {
    const sim = runBanditSimulation(200, 30, 12345);
    expect(sim.finalRegret.thompson).toBeLessThan(sim.finalRegret.fixedFull);
    expect(sim.finalRegret.thompson).toBeLessThan(sim.finalRegret.random);
    expect(sim.csv.split("\n").length).toBe(201);
  });
});
