import { type KeyboardEvent, useState } from "react";
import type { ConceptView, LectureDetail } from "../schemas";
import { ConceptPanel } from "./ConceptPanel";
import { firstToShow, labelLines, layout, masteryLevel, type Point } from "./mapLayout";
import type { Proof } from "./ProofView";

// The lecture as a graph. Size = importance, color = mastery, arrows point to what a concept needs.
// A pulsing ring marks a prerequisite that will be reviewed next.
export function ConceptMap({ lecture, onProof }: { lecture: LectureDetail; onProof: (p: Proof) => void }) {
  const pulsing = new Set(lecture.cards.filter((c) => c.reviewFirst).map((c) => c.conceptId));
  const [chosenId, setChosenId] = useState<string | null>(null);
  const selectedId = chosenId ?? firstToShow(lecture.concepts, pulsing);
  const selected = lecture.concepts.find((c) => c.id === selectedId);
  if (!selected) return <p className="muted">No concepts were found in this lecture.</p>;
  return (
    <div className="grid gap-6 lg:grid-cols-3 items-start">
      <div className="lg:col-span-2 space-y-3">
        <MapDrawing lecture={lecture} pulsing={pulsing} selectedId={selected.id} onSelect={setChosenId} />
        <Legend />
      </div>
      <ConceptPanel lecture={lecture} concept={selected} pulse={pulsing.has(selected.id)} onSelect={setChosenId} onProof={onProof} />
    </div>
  );
}

interface DrawingProps {
  lecture: LectureDetail;
  pulsing: Set<string | null>;
  selectedId: string;
  onSelect: (id: string) => void;
}

// The SVG itself: arrows first, circles on top.
function MapDrawing({ lecture, pulsing, selectedId, onSelect }: DrawingProps) {
  const { pos, width, height } = layout(lecture.concepts);
  return (
    <div className="panel overflow-x-auto p-2">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[560px]" role="group" aria-label="Concept map">
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0,0 L10,5 L0,10 z" fill="var(--text-secondary)" />
          </marker>
        </defs>
        {lecture.links.map((l) => <Arrow key={l.from + l.to} from={pos.get(l.from)!} to={pos.get(l.to)!} />)}
        {lecture.concepts.map((c) => (
          <Node key={c.id} concept={c} at={pos.get(c.id)!} pulse={pulsing.has(c.id)} selected={c.id === selectedId} onSelect={() => onSelect(c.id)} />
        ))}
      </svg>
    </div>
  );
}

// A "needs" arrow from a concept to its prerequisite, stopping at the edge of each circle.
function Arrow({ from, to }: { from: Point; to: Point }) {
  const len = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const ux = (to.x - from.x) / len;
  const uy = (to.y - from.y) / len;
  return (
    <line
      x1={from.x + ux * from.r}
      y1={from.y + uy * from.r}
      x2={to.x - ux * (to.r + 6)}
      y2={to.y - uy * (to.r + 6)}
      stroke="var(--text-secondary)"
      strokeOpacity="0.5"
      strokeWidth="1.5"
      markerEnd="url(#arrow)"
    />
  );
}

interface NodeProps {
  concept: ConceptView;
  at: Point;
  pulse: boolean;
  selected: boolean;
  onSelect: () => void;
}

// One concept circle. It can be focused with Tab and opened with Enter or Space.
function Node({ concept, at, pulse, selected, onSelect }: NodeProps) {
  const level = masteryLevel(concept.mastery);
  // Enter or Space opens the concept, like a real button.
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    onSelect();
  };
  const label = `${concept.name}: ${level.word}${pulse ? ", review this next" : ""}`;
  return (
    <g role="button" tabIndex={0} aria-pressed={selected} aria-label={label} onClick={onSelect} onKeyDown={onKey} className="cursor-pointer">
      {pulse && <circle cx={at.x} cy={at.y} r={at.r + 9} fill="none" stroke="var(--mastery-low)" strokeWidth="3" className="pulse-ring" />}
      <circle cx={at.x} cy={at.y} r={at.r} fill={level.color} stroke={selected ? "var(--text-primary)" : "var(--bg-surface)"} strokeWidth={selected ? 3 : 2} />
      <NodeLabel name={concept.name} at={at} bold={selected} />
    </g>
  );
}

// The concept name to the right of its circle, with a halo so arrows never hide it.
function NodeLabel({ name, at, bold }: { name: string; at: Point; bold: boolean }) {
  const lines = labelLines(name);
  return lines.map((line, i) => (
    <text
      key={line}
      x={at.x + at.r + 8}
      y={at.y + 5 + (i - (lines.length - 1) / 2) * 17}
      fontSize="15"
      fontWeight={bold ? 700 : 500}
      fill="var(--text-primary)"
      stroke="var(--bg-surface)"
      strokeWidth="5"
      paintOrder="stroke"
    >
      {line}
    </text>
  ));
}

// What the colors and sizes mean.
function Legend() {
  const levels = [null, 0.3, 0.6, 0.9].map(masteryLevel);
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm muted" aria-label="Legend">
      {levels.map((l) => (
        <li key={l.word} className="flex items-center gap-2">
          <span className="inline-block h-3 w-3 rounded-full" style={{ background: l.color }} aria-hidden="true" />
          {l.word}
        </li>
      ))}
      <li>Bigger circle = more important. Arrows point to what a concept needs.</li>
    </ul>
  );
}
