import { useState } from "react";

/** Splits text into sentences. */
export function sentencesOf(text: string): string[] {
  return text.split(/(?<=[.!?:;])\s+/).map((s) => s.trim()).filter(Boolean);
}

/** One sentence per line (helps when dense text is hard to read). */
export function Sentences({ text, className = "" }: { text: string; className?: string }) {
  return (
    <div className={`space-y-2 ${className}`}>
      {sentencesOf(text).map((s, i) => (
        <p key={i}>{s}</p>
      ))}
    </div>
  );
}

/** Long text shown two sentences at a time, with a Next button. */
export function Chunked({ text, className = "", perChunk = 2 }: { text: string; className?: string; perChunk?: number }) {
  const all = sentencesOf(text);
  const chunks = Array.from({ length: Math.ceil(all.length / perChunk) }, (_, i) => all.slice(i * perChunk, (i + 1) * perChunk).join(" "));
  const [i, setI] = useState(0);
  if (chunks.length <= 1) return <p className={className}>{text}</p>;
  const at = Math.min(i, chunks.length - 1);
  return (
    <div className="space-y-4">
      <p key={at} className={`fade-up ${className}`}>
        {chunks[at]}
      </p>
      <div className="flex items-center gap-3">
        {at > 0 && (
          <button type="button" className="btn-secondary min-h-[40px] py-2" onClick={() => setI(at - 1)}>
            Back
          </button>
        )}
        {at < chunks.length - 1 && (
          <button type="button" className="btn-primary min-h-[40px] py-2" onClick={() => setI(at + 1)}>
            Next
          </button>
        )}
        <span className="muted" aria-live="polite">
          Part {at + 1} of {chunks.length}
        </span>
      </div>
    </div>
  );
}
