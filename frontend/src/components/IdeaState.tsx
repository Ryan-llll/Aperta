// Plain-word states with colour AND shape, so nothing relies on colour alone.

export type ConceptStateKey = "know" | "learning" | "needs" | "new";

/** Per idea: "Know it" (green check), "Learning" (amber half circle), "Needs work" (red dot). */
export function conceptState(p: number | null): { key: ConceptStateKey; word: string; color: string } {
  if (p === null) return { key: "new", word: "Not started", color: "var(--mastery-new)" };
  if (p < 0.5) return { key: "needs", word: "Needs work", color: "var(--mastery-low)" };
  if (p < 0.8) return { key: "learning", word: "Learning", color: "var(--mastery-mid)" };
  return { key: "know", word: "Know it", color: "var(--mastery-high)" };
}

/** Word state for a progress bar (share of ideas learned). */
export function progressWord(share: number, started = true): string {
  if (!started || share < 0.25) return "Just started";
  if (share < 0.6) return "Getting there";
  if (share < 0.9) return "Almost there";
  return "Ready";
}

/** The shape for a state, drawn in its colour. */
export function StateIcon({ state, size = 16 }: { state: ConceptStateKey; size?: number }) {
  const c = conceptState(state === "know" ? 1 : state === "learning" ? 0.6 : state === "needs" ? 0.1 : null).color;
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" className="shrink-0">
      {state === "know" && (
        <>
          <circle cx="8" cy="8" r="7.5" fill={c} />
          <path d="M4.5 8.3l2.3 2.3 4.7-4.9" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {state === "learning" && (
        <>
          <circle cx="8" cy="8" r="6.5" fill="none" stroke={c} strokeWidth="2" />
          <path d="M8 1.5a6.5 6.5 0 0 1 0 13z" fill={c} />
        </>
      )}
      {state === "needs" && <circle cx="8" cy="8" r="5" fill={c} />}
      {state === "new" && <circle cx="8" cy="8" r="6" fill="none" stroke="var(--text-secondary)" strokeWidth="1.5" strokeDasharray="3 2.5" />}
    </svg>
  );
}

/** "Know it" with its shape: used in legends and lists. */
export function StateLabel({ p }: { p: number | null }) {
  const s = conceptState(p);
  return (
    <span className="inline-flex items-center gap-1.5">
      <StateIcon state={s.key} />
      {s.word}
    </span>
  );
}

/** A progress bar with its word state and "X of Y ideas learned". */
export function IdeasBar({ learned, total, practiced = learned > 0, unit = "ideas learned" }: { learned: number; total: number; practiced?: boolean; unit?: string }) {
  const share = total ? learned / total : 0;
  return (
    <div className="space-y-2">
      <div role="meter" aria-label={unit} aria-valuemin={0} aria-valuemax={total} aria-valuenow={learned} aria-valuetext={`${learned} of ${total} ${unit}`} className="h-2.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
        <div className="h-full rounded-full bg-[var(--mastery-high)] transition-all duration-700" style={{ width: `${Math.max(share * 100, learned ? 4 : 0)}%` }} />
      </div>
      <p className="flex flex-wrap justify-between gap-x-3">
        <span className="font-bold">{progressWord(share, practiced)}</span>
        <span className="muted">
          {learned} of {total} {unit}
        </span>
      </p>
    </div>
  );
}
