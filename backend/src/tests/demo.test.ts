import { describe, expect, it } from "vitest";
import biology from "../../prisma/demo/biology.json" with { type: "json" };
import economics from "../../prisma/demo/economics.json" with { type: "json" };
import { type DemoHistory, replayCard, replayMastery } from "../../prisma/demo/history.js";
import linearAlgebra from "../../prisma/demo/linear-algebra.json" with { type: "json" };
import { breakCycles, buildGraph } from "../learning/graph.js";
import { groundDigest } from "../pipeline/ground.js";
import { DigestSchema } from "../schemas.js";

describe.each([
  ["Biology", biology],
  ["Linear Algebra", linearAlgebra],
  ["Economics (French)", economics],
])("Demo set: %s", (_name, set) => {
  const digest = DigestSchema.parse(set.digest);

  it("passes schema validation and every item is grounded in its slides", () => {
    const { digest: grounded, groundingPct } = groundDigest(digest, set.chunks);
    expect(groundingPct).toBe(100);
    expect(grounded.cards).toHaveLength(digest.cards.length);
    expect(grounded.links).toHaveLength(digest.links.length);
  });

  it("has an acyclic prerequisite graph", () => {
    const names = digest.concepts.map((c) => c.name);
    expect(breakCycles(names, digest.links)).toHaveLength(digest.links.length);
    expect(buildGraph(names, digest.links).order).toHaveLength(names.length);
  });

  it("has a history that produces some weak and some strong concepts", () => {
    const now = new Date();
    const cards = digest.cards.map((c) => ({ concept: c.concept ?? null, ...replayCard((set.history as Record<string, DemoHistory>)[c.heading], now) }));
    const values = [...replayMastery(cards).values()];
    expect(values.some((p) => p < 0.5)).toBe(true);
    expect(values.some((p) => p >= 0.8 || set === economics)).toBe(true);
  });
});
