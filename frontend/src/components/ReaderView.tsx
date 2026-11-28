import { Pause, Play } from "lucide-react";
import { type MouseEvent, useEffect, useMemo, useState } from "react";
import { useApp } from "../context/AppContext";
import type { Chunk } from "../schemas";
import { ReaderSettings, type ReaderPrefs, startPrefs } from "./ReaderSettings";
import { useSpeech } from "./speech";

// Splits every slide into sentences, keeping the slide label.
function toSentences(chunks: Chunk[]) {
  return chunks.flatMap((c) => c.text.split(/(?<=[.!?])\s+/).filter(Boolean).map((text) => ({ label: c.label, text })));
}

// The reading ruler: a band that follows the mouse, or moves with the arrow keys.
function useRuler(on: boolean) {
  const [y, setY] = useState(116);
  useEffect(() => {
    if (!on) return;
    // Moves the ruler one line up or down.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      setY((old) => Math.max(24, old + (e.key === "ArrowDown" ? 28 : -28)));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [on]);
  // Follows the mouse inside the reading area.
  const follow = (e: MouseEvent<HTMLElement>) => on && setY(e.clientY - e.currentTarget.getBoundingClientRect().top);
  return { y, follow };
}

// Read & Listen: comfortable text, read aloud sentence by sentence with the current word highlighted.
export function ReaderView({ chunks, language }: { chunks: Chunk[]; language: string }) {
  const { user } = useApp();
  const [prefs, setPrefs] = useState<ReaderPrefs>(() => startPrefs(user?.supportPrefs ?? []));
  const sentences = useMemo(() => toSentences(chunks), [chunks]);
  const speech = useSpeech(useMemo(() => sentences.map((s) => s.text), [sentences]), language);
  const ruler = useRuler(prefs.ruler);
  useEffect(() => localStorage.setItem("aperta_reader", JSON.stringify(prefs)), [prefs]);
  useEffect(() => () => window.speechSynthesis?.cancel(), []);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start gap-3">
        <PlayButton playing={speech.playing} onToggle={speech.toggle} />
        <div className="flex-1 min-w-[240px]">
          <ReaderSettings prefs={prefs} onChange={setPrefs} />
        </div>
      </div>
      <div className="panel relative overflow-hidden p-6 sm:p-10" onMouseMove={ruler.follow}>
        {prefs.ruler && (
          <div aria-hidden="true" style={{ top: ruler.y - 24 }} className="pointer-events-none absolute inset-x-0 h-12 border-y-2 border-[var(--accent)] bg-[var(--accent)]/10" />
        )}
        <ReadingText sentences={sentences} prefs={prefs} active={speech.active} word={speech.word} />
      </div>
    </div>
  );
}

// Read aloud / Pause. Hidden when the browser has no voices.
function PlayButton({ playing, onToggle }: { playing: boolean; onToggle: () => void }) {
  if (!("speechSynthesis" in window)) return null;
  const Icon = playing ? Pause : Play;
  return (
    <button type="button" onClick={onToggle} className="btn-primary">
      <Icon className="w-4 h-4" aria-hidden="true" />
      {playing ? "Pause" : "Read aloud"}
    </button>
  );
}

interface TextProps {
  sentences: Array<{ label: string; text: string }>;
  prefs: ReaderPrefs;
  active: number | null;
  word: [number, number] | null;
}

// The text in the student's chosen size, spacing and font. The spoken sentence and word are marked.
function ReadingText({ sentences, prefs, active, word }: TextProps) {
  const style = { fontSize: prefs.size, lineHeight: prefs.lineHeight, letterSpacing: `${prefs.letterSpacing}em`, maxWidth: `${prefs.width}ch` };
  return (
    <div className={`mx-auto space-y-3 ${prefs.lexend ? "font-lexend" : ""}`} style={style}>
      {sentences.map((s, i) => (
        <div key={i}>
          {s.label !== sentences[i - 1]?.label && <h3 className="label-caps pt-6 pb-2">{s.label}</h3>}
          <p className={`rounded-lg px-2 py-1 ${active === i ? "bg-[var(--accent-soft)]" : ""}`}>
            <Spoken text={s.text} word={active === i ? word : null} />
          </p>
        </div>
      ))}
    </div>
  );
}

// A sentence with the word being spoken highlighted.
function Spoken({ text, word }: { text: string; word: [number, number] | null }) {
  if (!word) return <>{text}</>;
  return (
    <>
      {text.slice(0, word[0])}
      <mark className="rounded bg-[var(--accent)] text-[var(--accent-fg)]">{text.slice(word[0], word[1])}</mark>
      {text.slice(word[1])}
    </>
  );
}
