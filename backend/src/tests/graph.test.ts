import { describe, expect, it } from "vitest";
import { breakCycles, buildGraph, layers, pageRank, topoSort } from "../learning/graph.js";

describe("Concept graph", () => {
  it("drops the edge that closes a cycle and keeps the rest", () => {
    const edges = [
      { from: "A", to: "B" },
      { from: "B", to: "C" },
      { from: "C", to: "A" },
    ];
    const kept = breakCycles(["A", "B", "C"], edges);
    expect(kept).toHaveLength(2);
    expect(kept).not.toContainEqual({ from: "C", to: "A" });
  });

  it("keeps a graph that has no cycle unchanged", () => {
    const edges = [
      { from: "A", to: "B" },
      { from: "A", to: "C" },
      { from: "B", to: "C" },
    ];
    expect(breakCycles(["A", "B", "C"], edges)).toEqual(edges);
  });

  it("puts every concept after the concepts it needs", () => {
    const edges = [
      { from: "Eigenvector", to: "Matrix" },
      { from: "Matrix", to: "Vector" },
      { from: "Eigenvalue", to: "Eigenvector" },
    ];
    const order = topoSort(["Eigenvalue", "Eigenvector", "Matrix", "Vector"], edges);
    expect(order).toEqual(["Vector", "Matrix", "Eigenvector", "Eigenvalue"]);
  });

  it("ranks the concept everything needs as most important", () => {
    const nodes = ["Vector", "Matrix", "Eigenvector"];
    const edges = [
      { from: "Matrix", to: "Vector" },
      { from: "Eigenvector", to: "Vector" },
    ];
    const rank = pageRank(nodes, edges);
    expect(rank.get("Vector")!).toBeGreaterThan(rank.get("Matrix")!);
    const total = [...rank.values()].reduce((a, b) => a + b, 0);
    expect(total).toBeCloseTo(1, 5);
  });

  it("gives each concept a layer one deeper than what it needs", () => {
    const edges = [
      { from: "B", to: "A" },
      { from: "C", to: "B" },
      { from: "C", to: "A" },
    ];
    const layer = layers(["A", "B", "C"], edges);
    expect([layer.get("A"), layer.get("B"), layer.get("C")]).toEqual([0, 1, 2]);
  });

  it("builds a full graph even when the AI returns a cycle", () => {
    const graph = buildGraph(["A", "B"], [
      { from: "A", to: "B" },
      { from: "B", to: "A" },
    ]);
    expect(graph.order).toHaveLength(2);
    expect(Math.max(...graph.importance.values())).toBe(1);
  });
});
