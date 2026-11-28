import { X } from "lucide-react";
import { useEffect } from "react";
import type { Chunk } from "../schemas";

interface SourceDrawerProps {
  chunk: Chunk | null;
  highlightTerm?: string;
  onClose: () => void;
}

function renderHighlighted(text: string, term?: string) {
  if (!term || term.trim().length < 2) return text;
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));
  return parts.map((part, i) =>
    part.toLowerCase() === term.toLowerCase() ? (
      <mark
        key={i}
        className="rounded px-1 py-0.5 bg-[var(--accent-soft)] text-[var(--text-primary)] font-semibold"
      >
        {part}
      </mark>
    ) : (
      part
    )
  );
}

export function SourceDrawer({ chunk, highlightTerm, onClose }: SourceDrawerProps) {
  useEffect(() => {
    if (!chunk) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [chunk, onClose]);

  if (!chunk) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Original source: ${chunk.label}`}
      className="fixed inset-0 z-50 flex justify-end bg-black/40"
      onClick={onClose}
    >
      <div
        className="h-full w-full max-w-lg bg-[var(--bg-surface)] border-l border-[var(--border-subtle)] p-6 overflow-y-auto shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
          <div>
            <span className="font-mono-code text-xs uppercase tracking-wider text-[var(--accent)]">
              Original Source
            </span>
            <h3 className="font-editorial text-xl font-semibold mt-0.5">
              {chunk.label}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close source drawer"
            className="rounded-xl p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 text-base leading-relaxed text-[var(--text-primary)] whitespace-pre-wrap">
          {renderHighlighted(chunk.text, highlightTerm)}
        </div>
      </div>
    </div>
  );
}
