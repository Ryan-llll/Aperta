import { AlertCircle, CheckCircle2, Loader2, RefreshCw } from "lucide-react";

const STAGES = [
  { key: "QUEUED", label: "Queued" },
  { key: "PARSING", label: "Parsing slides & pages" },
  { key: "GENERATING", label: "Building plain-language bridge & cards" },
  { key: "VALIDATING", label: "Checking source grounding" },
  { key: "DONE", label: "Ready" },
];

interface ProcessingViewProps {
  status: string;
  error?: string | null;
  onRetry?: () => void;
}

export function ProcessingView({ status, error, onRetry }: ProcessingViewProps) {
  const currentIdx = STAGES.findIndex((s) => s.key === status);

  if (status === "FAILED") {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-[var(--danger)] bg-[var(--bg-surface)] p-6 space-y-4"
      >
        <div className="flex items-start gap-3">
          <AlertCircle className="w-6 h-6 text-[var(--danger)] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="font-editorial text-lg font-semibold">
              We could not process this document
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              {error || "The AI model or parser returned an error. No fake data was saved."}
            </p>
          </div>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] min-h-[44px]"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Try another upload
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      aria-live="polite"
      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4"
    >
      <div className="flex items-center gap-3">
        <Loader2 className="w-5 h-5 animate-spin text-[var(--accent)]" aria-hidden="true" />
        <h2 className="font-editorial text-lg font-semibold">
          Preparing your study workspace
        </h2>
      </div>

      <ol className="space-y-2.5">
        {STAGES.map((stage, idx) => {
          const isDone = currentIdx > idx || status === "DONE";
          const isCurrent = currentIdx === idx && status !== "DONE";
          return (
            <li key={stage.key} className="flex items-center gap-3 text-sm">
              {isDone ? (
                <CheckCircle2 className="w-4 h-4 text-[var(--success)] shrink-0" aria-hidden="true" />
              ) : isCurrent ? (
                <Loader2 className="w-4 h-4 animate-spin text-[var(--accent)] shrink-0" aria-hidden="true" />
              ) : (
                <span className="h-4 w-4 rounded-full border border-[var(--border-subtle)] shrink-0" />
              )}
              <span
                className={
                  isCurrent
                    ? "font-semibold text-[var(--text-primary)]"
                    : isDone
                      ? "text-[var(--text-secondary)]"
                      : "text-[var(--text-secondary)] opacity-60"
                }
              >
                {stage.label}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
