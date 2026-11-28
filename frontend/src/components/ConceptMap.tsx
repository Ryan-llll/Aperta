import { Maximize2, Minus, Plus } from "lucide-react";
import { type KeyboardEvent, type RefObject, useEffect, useMemo, useRef, useState } from "react";
import type { ConceptView, LectureDetail } from "../schemas";
import { ConceptPanel } from "./ConceptPanel";
import { conceptState, StateIcon } from "./IdeaState";
import { firstToShow, labelLines, layoutTree, type MapNode, ROOT, visibleConcepts } from "./mapLayout";
import { usePanZoom } from "./panZoom";
import type { Proof } from "./ProofView";

const CHAR_W = 8.8;
const nodeSize = (lines: string[], root = false) => ({
  w: Math.max(...lines.map((l) => l.length)) * (root ? 10.5 : CHAR_W) + (root ? 44 : 58),
  h: lines.length > 1 ? 62 : 44,
});

/**
 * The lecture as a mind map: the title in the centre, ideas branching out from the ideas they
 * build on. The 12 most important ideas show first. Branches open and close. Hover or select an
 * idea to see everything it needs. Words, colours and shapes show how well each idea is known.
 */
export function ConceptMap({ lecture, onProof, readOnly = false }: { lecture: LectureDetail; onProof?: (p: Proof) => void; readOnly?: boolean }) {
  const pulsing = useMemo(() => new Set(lecture.cards.filter((c) => c.reviewFirst).map((c) => c.conceptId)), [lecture.cards]);
  const [showAll, setShowAll] = useState(false);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const concepts = useMemo(() => visibleConcepts(lecture.concepts, showAll), [lecture.concepts, showAll]);
  const selectedId = chosenId ?? firstToShow(concepts, pulsing);
  const selected = lecture.concepts.find((c) => c.id === selectedId);
  const queued = lecture.cards.find((c) => c.reviewFirst);
  const queuedConcept = queued && lecture.concepts.find((c) => c.id === queued.conceptId);

  const toggle = (id: string) =>
    setCollapsed((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  if (lecture.concepts.length === 0) return <p className="muted">No ideas were found in this lecture.</p>;
  return (
    <div className={readOnly ? "" : "grid gap-6 2xl:grid-cols-[minmax(0,1fr)_360px] items-start"}>
      <div className="min-w-0 space-y-3">
        {!readOnly && queuedConcept && (
          <div role="status" className="review-first-banner flex flex-wrap items-center gap-3 rounded-2xl border-2 border-[var(--mastery-low)] bg-[var(--bg-surface)] px-4 py-3">
            <span className="relative flex h-3 w-3" aria-hidden="true">
              <span className="pulse-ring absolute inline-flex h-full w-full rounded-full bg-[var(--mastery-low)]" />
              <span className="relative inline-flex h-3 w-3 rounded-full bg-[var(--mastery-low)]" />
            </span>
            <p className="flex-1 font-bold">Review first: {queuedConcept.name}</p>
            <button type="button" className="btn-link" onClick={() => setChosenId(queuedConcept.id)}>
              Show it
            </button>
          </div>
        )}
        <MindMap
          lecture={lecture}
          concepts={concepts}
          collapsed={collapsed}
          pulsing={pulsing}
          selectedId={readOnly ? null : (selected?.id ?? null)}
          hoverId={hoverId}
          onHover={setHoverId}
          onSelect={readOnly ? undefined : setChosenId}
          onToggle={toggle}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ul className="flex flex-wrap gap-x-5 gap-y-2" aria-label="What the colours mean">
            {(["know", "learning", "needs"] as const).map((k) => (
              <li key={k} className="flex items-center gap-2">
                <StateIcon state={k} size={18} />
                {conceptState(k === "know" ? 1 : k === "learning" ? 0.6 : 0.1).word}
              </li>
            ))}
          </ul>
          {lecture.concepts.length > 12 && (
            <button type="button" className="btn-secondary min-h-[40px] py-2" onClick={() => setShowAll((s) => !s)}>
              {showAll ? "Show main ideas" : `Show all ${lecture.concepts.length}`}
            </button>
          )}
        </div>
      </div>
      {!readOnly && selected && onProof && <ConceptPanel lecture={lecture} concept={selected} pulse={pulsing.has(selected.id)} onSelect={setChosenId} onProof={onProof} />}
    </div>
  );
}

interface MindMapProps {
  lecture: LectureDetail;
  concepts: ConceptView[];
  collapsed: Set<string>;
  pulsing: Set<string | null>;
  selectedId: string | null;
  hoverId: string | null;
  onHover: (id: string | null) => void;
  onSelect?: (id: string) => void;
  onToggle: (id: string) => void;
}

/** The drawn size of the map area in pixels, kept up to date as the window changes. */
function useBoxSize(ref: RefObject<SVGSVGElement | null>) {
  const [box, setBox] = useState({ w: 900, h: 600 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => el.clientWidth && setBox({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return box;
}

/** A soft curve from a parent's outer edge to a child's inner edge. */
function curve(ax: number, ay: number, bx: number, by: number): string {
  const mx = (ax + bx) / 2;
  return `M${ax},${ay} C${mx},${ay} ${mx},${by} ${bx},${by}`;
}

function MindMap({ lecture, concepts, collapsed, pulsing, selectedId, hoverId, onHover, onSelect, onToggle }: MindMapProps) {
  const zoom = usePanZoom();
  const byId = new Map(concepts.map((c) => [c.id, c]));
  const title = lecture.title ?? lecture.filename;
  const sizes = useMemo(() => {
    const rootLines = labelLines(title, 20);
    const m = new Map<string, { w: number; h: number; lines: string[] }>([[ROOT, { ...nodeSize(rootLines, true), lines: rootLines }]]);
    for (const c of concepts) {
      const lines = labelLines(c.name);
      m.set(c.id, { ...nodeSize(lines), lines });
    }
    return m;
  }, [concepts, title]);
  const { nodes, parent } = useMemo(() => layoutTree(concepts, lecture.links, collapsed, (id) => sizes.get(id)!.w), [concepts, lecture.links, collapsed, sizes]);
  const shown = [...nodes.values()];
  const minX = Math.min(...shown.map((n) => n.x - sizes.get(n.id)!.w / 2)) - 50;
  const maxX = Math.max(...shown.map((n) => n.x + sizes.get(n.id)!.w / 2)) + 50;
  const minY = Math.min(...shown.map((n) => n.y)) - 60;
  const maxY = Math.max(...shown.map((n) => n.y)) + 60;
  const width = maxX - minX;
  const height = maxY - minY;
  // Labels stay readable: the view fits the whole map only down to 70% size; beyond that the student pans.
  const box = useBoxSize(zoom.svgRef);
  const fit = Math.min(1, Math.max(0.7, Math.min(box.w / width, box.h / height)));
  const viewW = box.w / fit;
  const viewH = box.h / fit;
  const viewBox = `${minX + width / 2 - viewW / 2} ${minY + height / 2 - viewH / 2} ${viewW} ${viewH}`;

  // A chosen idea that sits outside the visible area is brought to the middle.
  const selectedNode = selectedId ? nodes.get(selectedId) : undefined;
  const firstPick = useRef(true);
  useEffect(() => {
    if (firstPick.current) {
      firstPick.current = false;
      return;
    }
    if (!selectedNode) return;
    const { x, y, k } = zoom.view;
    const sx = selectedNode.x * k + x - (minX + width / 2);
    const sy = selectedNode.y * k + y - (minY + height / 2);
    if (Math.abs(sx) > viewW / 2 - 40 || Math.abs(sy) > viewH / 2 - 30) zoom.centerOn(selectedNode.x, selectedNode.y, minX + width / 2, minY + height / 2);
  }, [selectedId]);

  // Hover or selection: draw every prerequisite of that idea, not only its parent.
  const focusId = hoverId ?? selectedId;
  const extra = focusId
    ? lecture.links.filter((l) => l.from === focusId && parent.get(focusId) !== l.to && nodes.has(l.to) && nodes.has(l.from))
    : [];

  const edgePoints = (a: MapNode, b: MapNode) => {
    const sa = sizes.get(a.id)!;
    const sb = sizes.get(b.id)!;
    const dir = b.x >= a.x ? 1 : -1;
    return [a.x + (dir * sa.w) / 2, a.y, b.x - (dir * sb.w) / 2, b.y] as const;
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    const cx = minX + width / 2;
    const cy = minY + height / 2;
    const map: Record<string, () => void> = {
      "+": () => zoom.zoomIn(cx, cy),
      "=": () => zoom.zoomIn(cx, cy),
      "-": () => zoom.zoomOut(cx, cy),
      "0": zoom.reset,
      ArrowLeft: () => zoom.pan(40, 0),
      ArrowRight: () => zoom.pan(-40, 0),
      ArrowUp: () => zoom.pan(0, 40),
      ArrowDown: () => zoom.pan(0, -40),
    };
    if (map[e.key]) {
      e.preventDefault();
      map[e.key]();
    }
  };

  return (
    <div className="panel-raised relative overflow-hidden" tabIndex={0} onKeyDown={onKey} aria-label="Mind map. Plus and minus zoom, arrow keys move it, 0 resets. Tab moves between ideas.">
      <div className="absolute right-3 top-3 z-10 flex flex-col gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 shadow-sm">
        <button type="button" className="icon-btn" onClick={() => zoom.zoomIn(minX + width / 2, minY + height / 2)} aria-label="Zoom in">
          <Plus className="w-4 h-4" aria-hidden="true" />
        </button>
        <button type="button" className="icon-btn" onClick={() => zoom.zoomOut(minX + width / 2, minY + height / 2)} aria-label="Zoom out">
          <Minus className="w-4 h-4" aria-hidden="true" />
        </button>
        <button type="button" className="icon-btn" onClick={zoom.reset} aria-label="Reset view">
          <Maximize2 className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
      <svg
        ref={zoom.svgRef}
        viewBox={viewBox}
        className="w-full touch-none select-none cursor-grab active:cursor-grabbing"
        style={{ height: "min(62vh, 580px)", minHeight: 360 }}
        role="group"
        aria-label={`Ideas in ${title}`}
        onPointerDown={zoom.onPointerDown}
        onPointerMove={zoom.onPointerMove}
        onPointerUp={zoom.onPointerUp}
      >
        <g transform={zoom.transform}>
          {shown
            .filter((n) => n.id !== ROOT)
            .map((n) => {
              const p = nodes.get(parent.get(n.id) ?? ROOT)!;
              const [ax, ay, bx, by] = edgePoints(p, n);
              return <path key={`e-${n.id}`} d={curve(ax, ay, bx, by)} fill="none" stroke="var(--text-secondary)" strokeOpacity="0.45" strokeWidth="2" />;
            })}
          {extra.map((l) => {
            const [ax, ay, bx, by] = edgePoints(nodes.get(l.to)!, nodes.get(l.from)!);
            return <path key={`x-${l.from}-${l.to}`} d={curve(ax, ay, bx, by)} fill="none" stroke="var(--accent)" strokeWidth="2" strokeDasharray="6 5" />;
          })}
          <RootNode x={0} y={0} size={sizes.get(ROOT)!} />
          {shown
            .filter((n) => n.id !== ROOT)
            .map((n) => (
              <IdeaNode
                key={n.id}
                node={n}
                concept={byId.get(n.id)!}
                size={sizes.get(n.id)!}
                selected={n.id === selectedId}
                pulse={pulsing.has(n.id)}
                collapsed={collapsed.has(n.id)}
                onHover={onHover}
                onSelect={onSelect && (() => !zoom.wasDrag() && onSelect(n.id))}
                onToggle={() => onToggle(n.id)}
              />
            ))}
        </g>
      </svg>
    </div>
  );
}

function RootNode({ x, y, size }: { x: number; y: number; size: { w: number; h: number; lines: string[] } }) {
  return (
    <g aria-hidden="true">
      <rect x={x - size.w / 2} y={y - size.h / 2 - 6} width={size.w} height={size.h + 12} rx={22} fill="var(--accent)" />
      {size.lines.map((line, i) => (
        <text key={line} x={x} y={y + 7 + (i - (size.lines.length - 1) / 2) * 22} textAnchor="middle" fontSize="19" fontWeight={700} fill="var(--accent-fg)" fontFamily="'Fraunces Variable', Georgia, serif">
          {line}
        </text>
      ))}
    </g>
  );
}

interface IdeaProps {
  node: MapNode;
  concept: ConceptView;
  size: { w: number; h: number; lines: string[] };
  selected: boolean;
  pulse: boolean;
  collapsed: boolean;
  onHover: (id: string | null) => void;
  onSelect?: () => void;
  onToggle: () => void;
}

/** One idea: a rounded label with its state shape. Tab to it, Enter or Space opens it. */
function IdeaNode({ node, concept, size, selected, pulse, collapsed, onHover, onSelect, onToggle }: IdeaProps) {
  const s = conceptState(concept.mastery);
  const left = node.x - size.w / 2;
  const top = node.y - size.h / 2;
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    onSelect?.();
  };
  const onToggleKey = (e: KeyboardEvent) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    onToggle();
  };
  const toggleX = node.x + node.side * (size.w / 2 + 16);
  return (
    <g>
      <g
        role={onSelect ? "button" : undefined}
        tabIndex={onSelect ? 0 : undefined}
        aria-pressed={onSelect ? selected : undefined}
        aria-label={`${concept.name}: ${s.word}${pulse ? ", review this first" : ""}`}
        onClick={onSelect}
        onKeyDown={onKey}
        onPointerEnter={() => onHover(concept.id)}
        onPointerLeave={() => onHover(null)}
        onFocus={() => onHover(concept.id)}
        onBlur={() => onHover(null)}
        className={onSelect ? "cursor-pointer outline-none" : ""}
      >
        {pulse && <rect x={left - 7} y={top - 7} width={size.w + 14} height={size.h + 14} rx={26} fill="none" stroke="var(--mastery-low)" strokeWidth="3" className="pulse-ring" />}
        <rect x={left} y={top} width={size.w} height={size.h} rx={20} fill="var(--bg-surface)" stroke={selected ? "var(--focus-ring)" : s.color} strokeWidth={selected ? 3.5 : 2.5} strokeDasharray={s.key === "new" && !selected ? "6 4" : undefined} />
        <foreignObject x={left + 12} y={node.y - 10} width={20} height={20}>
          <StateIcon state={s.key} size={20} />
        </foreignObject>
        {size.lines.map((line, i) => (
          <text key={line} x={left + 40} y={node.y + 6 + (i - (size.lines.length - 1) / 2) * 20} fontSize="16" fontWeight={selected ? 700 : 600} fill="var(--text-primary)">
            {line}
          </text>
        ))}
      </g>
      {node.hasChildren && (
        <g role="button" tabIndex={0} aria-label={`${collapsed ? "Show" : "Hide"} ideas under ${concept.name}`} aria-expanded={!collapsed} onClick={onToggle} onKeyDown={onToggleKey} className="cursor-pointer">
          <circle cx={toggleX} cy={node.y} r={11} fill="var(--bg-surface)" stroke="var(--text-secondary)" strokeWidth="1.5" />
          <text x={toggleX} y={node.y + 5} textAnchor="middle" fontSize="16" fontWeight={700} fill="var(--text-primary)" aria-hidden="true">
            {collapsed ? "+" : "−"}
          </text>
        </g>
      )}
    </g>
  );
}
