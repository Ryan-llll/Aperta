// The concept graph. An edge { from, to } means "from needs to":
// the student should understand "to" before "from".
// This file has no imports so the frontend demo mode can use it too.

export interface Edge {
  from: string;
  to: string;
}

// Removes the edges that close a loop, so the graph has no cycles (a DAG).
// Depth-first search: an edge back to a node still on the current path closes a loop.
export function breakCycles(nodes: string[], edges: Edge[]): Edge[] {
  const state = new Map<string, "open" | "done">();
  const dropped = new Set<Edge>();
  // Walks every edge out of `node`, marking it "open" while we are inside it.
  const visit = (node: string) => {
    state.set(node, "open");
    for (const edge of edges.filter((e) => e.from === node)) {
      if (state.get(edge.to) === "open") dropped.add(edge);
      else if (!state.has(edge.to)) visit(edge.to);
    }
    state.set(node, "done");
  };
  nodes.forEach((n) => state.has(n) || visit(n));
  return edges.filter((e) => !dropped.has(e));
}

// Teaching order (Kahn's algorithm): a concept comes after everything it needs.
// Ties keep the original order, so the result is stable.
export function topoSort(nodes: string[], edges: Edge[]): string[] {
  const waitingOn = new Map(nodes.map((n) => [n, edges.filter((e) => e.from === n).length]));
  const order: string[] = [];
  let ready = nodes.filter((n) => waitingOn.get(n) === 0);
  while (ready.length > 0) {
    const next = ready[0];
    ready = ready.slice(1);
    order.push(next);
    for (const edge of edges.filter((e) => e.to === next)) {
      const left = waitingOn.get(edge.from)! - 1;
      waitingOn.set(edge.from, left);
      if (left === 0) ready.push(edge.from);
    }
  }
  return order;
}

// PageRank: a concept is important when important concepts need it.
// Each concept passes its score along its "needs" edges; 0.85 is the usual damping.
export function pageRank(nodes: string[], edges: Edge[], rounds = 30): Map<string, number> {
  const n = nodes.length;
  let rank = new Map(nodes.map((node) => [node, 1 / n]));
  for (let r = 0; r < rounds; r++) {
    const next = new Map(nodes.map((node) => [node, 0.15 / n]));
    for (const node of nodes) {
      const out = edges.filter((e) => e.from === node);
      const share = (0.85 * rank.get(node)!) / (out.length || n);
      const targets = out.length ? out.map((e) => e.to) : nodes;
      targets.forEach((t) => next.set(t, next.get(t)! + share));
    }
    rank = next;
  }
  return rank;
}

// Layer of each concept for drawing: 0 for concepts that need nothing,
// otherwise one more than the deepest concept it needs.
export function layers(order: string[], edges: Edge[]): Map<string, number> {
  const layer = new Map<string, number>();
  for (const node of order) {
    const needs = edges.filter((e) => e.from === node).map((e) => layer.get(e.to) ?? 0);
    layer.set(node, needs.length ? Math.max(...needs) + 1 : 0);
  }
  return layer;
}

// Runs every step: drop unknown edges, break cycles, sort for teaching, rank, and layer for drawing.
// Importance is scaled so the most important concept has 1.
export function buildGraph(nodes: string[], edges: Edge[]) {
  const known = edges.filter((e) => nodes.includes(e.from) && nodes.includes(e.to));
  const dag = breakCycles(nodes, known);
  const order = topoSort(nodes, dag);
  const rank = pageRank(nodes, dag);
  const top = Math.max(...rank.values(), Number.EPSILON);
  const importance = new Map(nodes.map((n) => [n, rank.get(n)! / top]));
  return { edges: dag, order, importance, layer: layers(order, dag) };
}
