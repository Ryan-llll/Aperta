import { describe, expect, it } from "vitest";
import { BKT, pickRootCause, updateMastery } from "../learning/mastery.js";

describe("Mastery (Bayesian Knowledge Tracing)", () => {
  it("goes up after a correct answer and down after a wrong one", () => {
    expect(updateMastery(BKT.init, true)).toBeGreaterThan(BKT.init);
    expect(updateMastery(0.7, false)).toBeLessThan(0.7);
  });

  it("matches the formula for one correct answer from the start value", () => {
    // Bayes: 0.3*0.9 / (0.3*0.9 + 0.7*0.2) = 0.6585..., then learning: + (1 - 0.6585) * 0.2
    expect(updateMastery(0.3, true)).toBeCloseTo(0.7268, 3);
  });

  it("always stays between 0 and 1", () => {
    let p = BKT.init;
    for (let i = 0; i < 50; i++) p = updateMastery(p, i % 3 !== 0);
    expect(p).toBeGreaterThan(0);
    expect(p).toBeLessThan(1);
  });
});

describe("Root-cause review", () => {
  it("picks the weakest prerequisite under 0.5", () => {
    const mastery = new Map([
      ["matrix", 0.26],
      ["transformation", 0.45],
      ["vector", 0.9],
    ]);
    expect(pickRootCause(["vector", "transformation", "matrix"], mastery)).toBe("matrix");
  });

  it("returns nothing when every prerequisite is strong enough", () => {
    expect(pickRootCause(["a", "b"], new Map([["a", 0.6], ["b", 0.9]]))).toBeNull();
  });

  it("treats a prerequisite never practiced as the start value", () => {
    expect(pickRootCause(["new"], new Map())).toBe("new");
  });
});
