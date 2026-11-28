import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import type { Chunk } from "../schemas";

export interface Proof {
  idx: number;
  phrase: string;
}

// Small link shown on every term, card and concept: opens the original slide.
export function SeeInSlide({ proof, onOpen }: { proof: Proof; onOpen: (proof: Proof) => void }) {
  return (
    <button type="button" onClick={() => onOpen(proof)} className="btn-link text-left">
      See in the slide
    </button>
  );
}

// Where the phrase starts in the text as a whole word (so "vector" does not match inside "vectors").
function findWhole(text: string, phrase: string): number {
  // True for letters and digits in any language.
  const isWordChar = (ch: string | undefined) => !!ch && /[\p{L}\p{N}]/u.test(ch);
  for (let at = text.indexOf(phrase); phrase && at >= 0; at = text.indexOf(phrase, at + 1)) {
    if (!isWordChar(text[at - 1]) && !isWordChar(text[at + phrase.length])) return at;
  }
  return -1;
}

// Splits the slide text around the matched phrase, so the phrase can be highlighted.
function splitAround(text: string, phrase: string): [string, string, string] {
  const at = findWhole(text, phrase);
  if (at < 0) return [text, "", ""];
  return [text.slice(0, at), text.slice(at, at + phrase.length), text.slice(at + phrase.length)];
}

// Moves focus to the close button and closes on Escape while the panel is open.
function useDialogKeys(open: boolean, onClose: () => void) {
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    closeButton.current?.focus();
    // Escape closes the panel.
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  return closeButton;
}

// Side panel with the original slide text and the grounded phrase highlighted.
export function ProofView({ proof, chunks, onClose }: { proof: Proof | null; chunks: Chunk[]; onClose: () => void }) {
  const chunk = proof ? chunks.find((c) => c.idx === proof.idx) : undefined;
  const closeButton = useDialogKeys(!!chunk, onClose);
  if (!proof || !chunk) return null;
  const [before, match, after] = splitAround(chunk.text, proof.phrase);
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="proof-title" onClick={(e) => e.stopPropagation()} className="h-full w-full max-w-lg overflow-y-auto bg-[var(--bg-surface)] p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 id="proof-title" className="font-editorial text-xl font-semibold">{chunk.label}</h2>
          <button ref={closeButton} type="button" onClick={onClose} aria-label="Close" className="rounded-xl p-2 hover:bg-[var(--bg-subtle)]">
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        <p className="text-sm muted">The original text of your slide. The highlighted words are where this comes from.</p>
        <p className="text-lg leading-relaxed">
          {before}
          {match && <mark className="rounded bg-[var(--accent-soft)] px-1 font-semibold text-[var(--text-primary)]">{match}</mark>}
          {after}
        </p>
      </div>
    </div>
  );
}
