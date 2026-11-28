import { CheckCircle2, Circle, Loader2 } from "lucide-react";
import type { LectureStage } from "../schemas";

const STAGES: Array<{ key: LectureStage; label: string }> = [
  { key: "READING", label: "Reading" },
  { key: "UNDERSTANDING", label: "Understanding" },
  { key: "CHECKING", label: "Checking against your slides" },
  { key: "READY", label: "Ready" },
];

// The four build steps, with a tick on finished steps and a spinner on the current one.
export function ProcessingView({ stage }: { stage: LectureStage }) {
  const current = STAGES.findIndex((s) => s.key === stage);
  return (
    <ol aria-live="polite" className="panel p-6 space-y-3">
      {STAGES.map((s, i) => {
        const done = i < current || stage === "READY";
        const active = i === current && stage !== "READY";
        const Icon = done ? CheckCircle2 : active ? Loader2 : Circle;
        return (
          <li key={s.key} className={`flex items-center gap-3 ${active ? "font-semibold" : done ? "" : "muted"}`}>
            <Icon
              className={`w-5 h-5 ${done ? "text-[var(--success)]" : active ? "animate-spin text-[var(--accent)]" : ""}`}
              aria-hidden="true"
            />
            {s.label}
            {active && <span className="sr-only">(in progress)</span>}
          </li>
        );
      })}
    </ol>
  );
}
