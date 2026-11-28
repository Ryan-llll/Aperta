// Mind-map layout. No React here, only the tree and its coordinates.
//
// Tree: the lecture title is the centre. Each idea hangs under its most important prerequisite
// (the idea it builds on that matters most), so every idea has exactly one parent and lines
// never cross. Ideas that need nothing hang from the centre. Other prerequisites are drawn only
// when the student hovers or selects an idea.
import type { ConceptView } from "../schemas";

export const ROOT = "__root__";
const GAP = 60; // space between the widest idea of one level and the next (room for the fold button)
const ROW = 64; // vertical space per leaf

export interface MapNode {
  id: string;
  x: number;
  y: number;
  depth: number;
  side: -1 | 1;
  hasChildren: boolean;
}

/** The ideas to show: the 12 most important, or all of them. */
export function visibleConcepts(concepts: ConceptView[], showAll: boolean, max = 12): ConceptView[] {
  if (showAll || concepts.length <= max) return concepts;
  const keep = new Set([...concepts].sort((a, b) => b.importance - a.importance).slice(0, max).map((c) => c.id));
  return concepts.filter((c) => keep.has(c.id));
}

/** Parent of each visible idea: its most important visible prerequisite, else the centre. */
export function parentsOf(concepts: ConceptView[], links: Array<{ from: string; to: string }>): Map<string, string> {
  const byId = new Map(concepts.map((c) => [c.id, c]));
  const parent = new Map<string, string>();
  for (const c of concepts) {
    const prereqs = links.filter((l) => l.from === c.id && byId.has(l.to)).map((l) => byId.get(l.to)!);
    prereqs.sort((a, b) => b.importance - a.importance);
    parent.set(c.id, prereqs[0]?.id ?? ROOT);
  }
  return parent;
}

/** Children lists, most important first. */
function childrenOf(concepts: ConceptView[], parent: Map<string, string>): Map<string, string[]> {
  const imp = new Map(concepts.map((c) => [c.id, c.importance]));
  const kids = new Map<string, string[]>();
  for (const [child, p] of parent) kids.set(p, [...(kids.get(p) ?? []), child]);
  for (const list of kids.values()) list.sort((a, b) => (imp.get(b) ?? 0) - (imp.get(a) ?? 0));
  return kids;
}

/**
 * Places the tree: the centre at x = 0, its branches split between the right and left side
 * (balanced by size), each subtree stacked so leaves never overlap. Collapsed ideas hide their children.
 * Each level sits just past the widest idea of the level before it, so the map stays compact.
 */
export function layoutTree(concepts: ConceptView[], links: Array<{ from: string; to: string }>, collapsed: Set<string>, widthOf: (id: string) => number = () => 200) {
  const parent = parentsOf(concepts, links);
  const kids = childrenOf(concepts, parent);
  const shownKids = (id: string) => (collapsed.has(id) ? [] : (kids.get(id) ?? []));
  const leaves = (id: string): number => {
    const k = shownKids(id);
    return k.length ? k.reduce((s, c) => s + leaves(c), 0) : 1;
  };

  // Split the centre's branches into two sides of similar height.
  const sides: Record<-1 | 1, string[]> = { [-1]: [], [1]: [] } as Record<-1 | 1, string[]>;
  const height = { [-1]: 0, [1]: 0 } as Record<-1 | 1, number>;
  for (const b of kids.get(ROOT) ?? []) {
    const side: -1 | 1 = height[1] <= height[-1] ? 1 : -1;
    sides[side].push(b);
    height[side] += leaves(b);
  }

  const nodes = new Map<string, MapNode>();
  const place = (id: string, depth: number, side: -1 | 1, top: number): number => {
    const k = shownKids(id);
    let y: number;
    if (k.length === 0) {
      y = top + ROW / 2;
    } else {
      let cursor = top;
      const ys = k.map((c) => {
        const cy = place(c, depth + 1, side, cursor);
        cursor += leaves(c) * ROW;
        return cy;
      });
      y = (ys[0] + ys[ys.length - 1]) / 2;
    }
    nodes.set(id, { id, x: 0, y, depth, side, hasChildren: (kids.get(id) ?? []).length > 0 });
    return y;
  };
  for (const side of [1, -1] as const) {
    let cursor = (-height[side] * ROW) / 2;
    for (const b of sides[side]) {
      place(b, 1, side, cursor);
      cursor += leaves(b) * ROW;
    }
  }
  nodes.set(ROOT, { id: ROOT, x: 0, y: 0, depth: 0, side: 1, hasChildren: true });

  // Column positions per side: centre of level d = edge of level d-1 + GAP + half the widest idea at d.
  for (const side of [1, -1] as const) {
    const placed = [...nodes.values()].filter((n) => n.side === side && n.depth > 0);
    const widest: number[] = [widthOf(ROOT)];
    for (const n of placed) widest[n.depth] = Math.max(widest[n.depth] ?? 0, widthOf(n.id));
    const centre: number[] = [0];
    for (let d = 1; d < widest.length; d++) centre[d] = centre[d - 1] + (widest[d - 1] ?? 0) / 2 + GAP + (widest[d] ?? 0) / 2;
    for (const n of placed) n.x = side * centre[n.depth];
  }
  return { nodes, parent };
}

/** Breaks a long name into at most two lines of about 18 characters. */
export function labelLines(name: string, max = 18): string[] {
  if (name.length <= max || !name.includes(" ")) return [name];
  const words = name.split(" ");
  let first = "";
  while (words.length && (first + " " + words[0]).trim().length <= max) first = (first + " " + words.shift()).trim();
  if (!first) first = words.shift()!;
  const rest = words.join(" ");
  return rest ? [first, rest.length > max + 4 ? rest.slice(0, max + 2) + "…" : rest] : [first];
}

/** The idea to show first: the one to review next, else the weakest practised one, else the most important. */
export function firstToShow(concepts: ConceptView[], pulsing: Set<string | null>): string | undefined {
  const practiced = concepts.filter((c) => c.mastery !== null).sort((a, b) => a.mastery! - b.mastery!);
  const top = [...concepts].sort((a, b) => b.importance - a.importance)[0];
  return (concepts.find((c) => pulsing.has(c.id)) ?? practiced[0] ?? top)?.id;
}
