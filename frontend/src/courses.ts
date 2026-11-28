// Mock course data shared by the Canvas and Professor view previews. Nothing here is fetched or stored.
import biology from "../../backend/prisma/demo/biology.json";
import economics from "../../backend/prisma/demo/economics.json";
import linearAlgebra from "../../backend/prisma/demo/linear-algebra.json";
import { buildGraph } from "../../backend/src/learning/graph";

export interface CourseFile {
  name: string;
  kind: "PDF" | "PPTX";
  week: number;
  /** The demo file this preview opens when the student builds a study set. */
  demoFile: string;
}

export interface Course {
  id: string;
  code: string;
  name: string;
  files: CourseFile[];
  ideas: Array<{ name: string }>;
  links: Array<{ from: string; to: string }>;
}

type DemoJson = { filename: string; digest: { concepts: Array<{ name: string }>; links: Array<{ from: string; to: string }> } };

function course(id: string, code: string, name: string, demo: DemoJson, others: Array<[string, CourseFile["kind"], number]>): Course {
  const main: CourseFile = { name: demo.filename, kind: demo.filename.endsWith(".pdf") ? "PDF" : "PPTX", week: others[0][2] + 1, demoFile: demo.filename };
  return {
    id,
    code,
    name,
    files: [main, ...others.map(([n, kind, week]) => ({ name: n, kind, week, demoFile: demo.filename }))],
    ideas: demo.digest.concepts,
    links: demo.digest.links,
  };
}

export const COURSES: Course[] = [
  course("eco110", "ECO 110", "Introduction to Economics", economics, [
    ["eco110-supply-and-demand.pdf", "PDF", 4],
    ["eco110-unemployment.pptx", "PPTX", 3],
  ]),
  course("math204", "MATH 204", "Linear Algebra", linearAlgebra, [["math204-vectors-and-bases.pdf", "PDF", 5]]),
  course("bio101", "BIO 101", "Cell Biology", biology, [
    ["bio101-photosynthesis.pptx", "PPTX", 6],
    ["bio101-dna-replication.pdf", "PDF", 5],
  ]),
];

export const CLASS_SIZE = 24;

/** Small seeded random numbers, so the mock class looks the same on every visit. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hash = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);

export interface ClassView {
  hard: Array<{ name: string; know: number }>;
  blocker: { from: string; to: string; students: number } | null;
  needSupport: number;
}

/** A simulated class of 24: deeper ideas are harder, and missing a prerequisite makes the next idea harder too. */
export function classView(c: Course): ClassView {
  const names = c.ideas.map((i) => i.name);
  const { edges, importance } = buildGraph(names, c.links);
  const needs = new Map(names.map((n) => [n, edges.filter((e) => e.from === n).map((e) => e.to)]));
  const depthMemo = new Map<string, number>();
  const depth = (n: string): number => {
    if (!depthMemo.has(n)) depthMemo.set(n, 1 + Math.max(0, ...needs.get(n)!.map(depth)));
    return depthMemo.get(n)!;
  };
  const deepest = Math.max(...names.map(depth));
  const rand = seeded(hash(c.id));
  const difficulty = new Map(names.map((n) => [n, 0.2 + (0.55 * (depth(n) - 1)) / Math.max(deepest - 1, 1) + (rand() - 0.5) * 0.15]));

  const students = Array.from({ length: CLASS_SIZE }, () => {
    const ability = 0.3 + rand() * 0.65;
    const known = new Map<string, boolean>();
    const knows = (n: string): boolean => {
      if (!known.has(n)) {
        const missing = needs.get(n)!.filter((p) => !knows(p)).length;
        const chance = 1 / (1 + Math.exp(-7 * (ability - difficulty.get(n)!))) * 0.55 ** missing;
        known.set(n, rand() < chance);
      }
      return known.get(n)!;
    };
    names.forEach(knows);
    return known;
  });

  const knowCount = (n: string) => students.filter((s) => s.get(n)).length;
  const hard = names
    .map((name) => ({ name, know: knowCount(name) }))
    .sort((a, b) => a.know - b.know || importance.get(b.name)! - importance.get(a.name)!)
    .slice(0, 5);

  let blocker: ClassView["blocker"] = null;
  for (const e of edges) {
    const stuck = students.filter((s) => !s.get(e.to) && !s.get(e.from)).length;
    if (!blocker || stuck > blocker.students) blocker = { from: e.to, to: e.from, students: stuck };
  }
  const needSupport = students.filter((s) => [...s.values()].filter(Boolean).length < names.length * 0.5).length;
  return { hard, blocker, needSupport };
}
