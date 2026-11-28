import { Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { type MouseEvent, useEffect, useMemo, useState } from "react";
import { api } from "../api";
import { useComfort } from "../context/ComfortContext";
import type { Chunk } from "../schemas";
import { FONT_CLASS, ReaderSettings, type ReaderPrefs, startPrefs } from "./ReaderSettings";
import { toSpeechLang, useSpeech } from "./speech";

const SPEEDS = [0.75, 1, 1.25];

/** Every slide split into sentences, keeping the slide label. */
function toSentences(chunks: Chunk[]) {
  return chunks.flatMap((c) =>
    c.text
      .split(/(?<=[.!?])\s+/)
      .filter(Boolean)
      .map((text) => ({ label: c.label, text }))
  );
}

/** The reading ruler: a band that follows the mouse, or moves line by line with the arrow keys. */
function useRuler(on: boolean, lineHeightPx: number) {
  const [y, setY] = useState(120);
  useEffect(() => {
    if (!on) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, select, textarea")) return;
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      setY((old) => Math.max(24, old + (e.key === "ArrowDown" ? lineHeightPx : -lineHeightPx)));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [on, lineHeightPx]);
  const follow = (e: MouseEvent<HTMLElement>) => on && setY(e.clientY - e.currentTarget.getBoundingClientRect().top);
  return { y, follow };
}

/** Read & Listen: comfortable text, read aloud with the current sentence and word highlighted. */
export function ReaderView({ chunks, language }: { chunks: Chunk[]; language: string }) {
  const { on } = useComfort();
  const [prefs, setPrefs] = useState<ReaderPrefs>(() => startPrefs({ spacing: on("spacing"), ruler: on("ruler"), large: on("largeText") }));
  const onePart = on("chunks");
  const [part, setPart] = useState(0);
  const shown = useMemo(() => (onePart ? chunks.slice(part, part + 1) : chunks), [chunks, onePart, part]);
  const sentences = useMemo(() => toSentences(shown), [shown]);
  const texts = useMemo(() => sentences.map((s) => s.text), [sentences]);
  const speech = useSpeech(texts, toSpeechLang(language), prefs.speed);
  const ruler = useRuler(prefs.ruler, Math.round(prefs.size * prefs.lineHeight));
  useEffect(() => {
    try {
      localStorage.setItem("aperta_reader", JSON.stringify(prefs));
    } catch {
      /* storage may be blocked; settings then last for this visit only */
    }
  }, [prefs]);
  const voiceOk = typeof window !== "undefined" && "speechSynthesis" in window;

  return (
    <div className="space-y-4">
      <div className="panel-raised p-3 flex flex-wrap items-center gap-2 sticky top-2 z-10">
        {voiceOk ? (
          <>
            <button type="button" className="icon-btn" onClick={() => speech.step(-1)} aria-label="Previous sentence">
              <SkipBack className="w-4 h-4" aria-hidden="true" />
            </button>
            <button type="button" onClick={() => {
                if (!speech.playing) void api.usage("listen");
                speech.toggle();
              }} className="btn-primary min-h-[40px] py-2">
              {speech.playing ? <Pause className="w-4 h-4" aria-hidden="true" /> : <Play className="w-4 h-4" aria-hidden="true" />}
              {speech.playing ? "Pause" : "Read aloud"}
            </button>
            <button type="button" className="icon-btn" onClick={() => speech.step(1)} aria-label="Next sentence">
              <SkipForward className="w-4 h-4" aria-hidden="true" />
            </button>
            <div className="segmented ml-2" role="group" aria-label="Reading speed">
              {SPEEDS.map((sp) => (
                <button key={sp} type="button" aria-pressed={prefs.speed === sp} onClick={() => setPrefs({ ...prefs, speed: sp })}>
                  {sp}×
                </button>
              ))}
            </div>
          </>
        ) : (
          <p className="text-sm muted px-2">This browser cannot read aloud. The text settings still work.</p>
        )}
      </div>
      <ReaderSettings prefs={prefs} onChange={setPrefs} />
      <div className="panel relative overflow-hidden p-6 sm:p-10" onMouseMove={ruler.follow}>
        {prefs.ruler && (
          <div aria-hidden="true" style={{ top: ruler.y - (prefs.size * prefs.lineHeight) / 2 - 4, height: prefs.size * prefs.lineHeight + 8 }} className="pointer-events-none absolute inset-x-0 border-y-2 border-[var(--accent)] bg-[var(--accent)]/10" />
        )}
        <div
          className={`mx-auto space-y-3 ${FONT_CLASS[prefs.font]}`}
          style={{ fontSize: prefs.size, lineHeight: prefs.lineHeight, letterSpacing: `${prefs.letterSpacing}em`, maxWidth: `${prefs.width}ch` }}
          lang={language === "ary" ? "ary-Latn" : language}
        >
          {sentences.map((s, i) => (
            <div key={i}>
              {s.label !== sentences[i - 1]?.label && <h3 className="label-caps pt-6 pb-2 font-sans">{s.label}</h3>}
              <p
                onClick={() => voiceOk && speech.playFrom(i)}
                className={`rounded-lg px-2 py-1 transition-colors ${voiceOk ? "cursor-pointer hover:bg-[var(--bg-subtle)]" : ""} ${speech.active === i ? "bg-[var(--accent-soft)]" : ""}`}
              >
                <Spoken text={s.text} word={speech.active === i ? speech.word : null} />
              </p>
            </div>
          ))}
        </div>
        {onePart && chunks.length > 1 && (
          <div className="mt-8 flex items-center justify-between gap-3 font-sans">
            <button type="button" className="btn-secondary" disabled={part === 0} onClick={() => setPart(part - 1)}>
              Back
            </button>
            <span className="text-sm muted">
              Part {part + 1} of {chunks.length}
            </span>
            <button type="button" className="btn-primary" disabled={part >= chunks.length - 1} onClick={() => setPart(part + 1)}>
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/** A sentence with the word being spoken highlighted. */
function Spoken({ text, word }: { text: string; word: [number, number] | null }) {
  if (!word) return <>{text}</>;
  return (
    <>
      {text.slice(0, word[0])}
      <mark className="rounded bg-[var(--accent)] px-0.5 text-[var(--accent-fg)]">{text.slice(word[0], word[1])}</mark>
      {text.slice(word[1])}
    </>
  );
}
