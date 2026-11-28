// Drawing helpers for the concept map. No React here, only numbers and words.
import type { ConceptView } from "../schemas";

const GAP_X = 230;
const GAP_Y = 115;
const TOP = 50;

export interface Point {
  x: number;
  y: number;
  r: number;
}

// Mastery in words and color. Same limits as the backend: under 0.5 needs work, 0.8 and up is strong.
export function masteryLevel(p: number | null) {
  if (p === null) return { word: "Not started", color: "var(--mastery-new)" };
  if (p < 0.5) return { word: "Needs work", color: "var(--mastery-low)" };
  if (p < 0.8) return { word: "Getting there", color: "var(--mastery-mid)" };
  return { word: "Strong", color: "var(--mastery-high)" };
}

// Places each concept: one row per layer (basics on top), spread evenly across the row.
// The circle grows with importance.
export function layout(concepts: ConceptView[]) {
  const rows = new Map<number, ConceptView[]>();
  concepts.forEach((c) => rows.set(c.layer, [...(rows.get(c.layer) ?? []), c]));
  const width = Math.max(640, ...[...rows.values()].map((row) => row.length * GAP_X));
  const pos = new Map<string, Point>();
  rows.forEach((row, layer) =>
    row.forEach((c, i) => {
      pos.set(c.id, { x: ((i + 0.5) * width) / row.length - 50, y: TOP + layer * GAP_Y, r: 14 + c.importance * 18 });
    })
  );
  return { pos, width, height: TOP + (rows.size - 1) * GAP_Y + 60 };
}

// Breaks a long name into at most two lines.
export function labelLines(name: string): string[] {
  if (name.length <= 14 || !name.includes(" ")) return [name];
  const words = name.split(" ");
  const half = Math.ceil(words.length / 2);
  return [words.slice(0, half).join(" "), words.slice(half).join(" ")];
}

// The concept to show first: the one to review next, else the weakest practiced one, else the first.
export function firstToShow(concepts: ConceptView[], pulsing: Set<string | null>): string | undefined {
  const practiced = concepts.filter((c) => c.mastery !== null).sort((a, b) => a.mastery! - b.mastery!);
  return (concepts.find((c) => pulsing.has(c.id)) ?? practiced[0] ?? concepts[0])?.id;
}
