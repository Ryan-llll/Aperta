import { Pause, Play, Ruler, Square } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Chunk } from "../schemas";

interface ReadListenModeProps {
  chunks: Chunk[];
  docLanguage?: string;
}

export function ReadListenMode({ chunks, docLanguage = "en" }: ReadListenModeProps) {
  const [fontFamily, setFontFamily] = useState<"lexend" | "sans">(() =>
    localStorage.getItem("claro_font") === "sans" ? "sans" : "lexend"
  );
  const [fontSize, setFontSize] = useState<number>(() =>
    Number(localStorage.getItem("claro_font_size") ?? 18)
  );
  const [lineHeight, setLineHeight] = useState<number>(() =>
    Number(localStorage.getItem("claro_line_height") ?? 1.7)
  );
  const [letterSpacing, setLetterSpacing] = useState<number>(() =>
    Number(localStorage.getItem("claro_letter_spacing") ?? 0.02)
  );
  const [measureCh, setMeasureCh] = useState<number>(() =>
    Number(localStorage.getItem("claro_measure") ?? 65)
  );
  const [rulerOn, setRulerOn] = useState(false);
  const [rulerY, setRulerY] = useState(220);

  // Audio playback state
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1.0);
  const [activeSentenceIdx, setActiveSentenceIdx] = useState<number | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceUri, setSelectedVoiceUri] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const stopRequestedRef = useRef(false);

  const sentences = useMemo(() => {
    const out: Array<{ chunkLabel: string; text: string }> = [];
    for (const chunk of chunks) {
      const split = chunk.text
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim())
        .filter(Boolean);
      for (const s of split) {
        out.push({ chunkLabel: chunk.label, text: s });
      }
    }
    return out;
  }, [chunks]);

  useEffect(() => {
    localStorage.setItem("claro_font", fontFamily);
    localStorage.setItem("claro_font_size", String(fontSize));
    localStorage.setItem("claro_line_height", String(lineHeight));
    localStorage.setItem("claro_letter_spacing", String(letterSpacing));
    localStorage.setItem("claro_measure", String(measureCh));
  }, [fontFamily, fontSize, lineHeight, letterSpacing, measureCh]);

  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const loadVoices = () => {
      const all = window.speechSynthesis.getVoices();
      const filtered = all.filter((v) =>
        v.lang.toLowerCase().startsWith(docLanguage.toLowerCase())
      );
      const list = filtered.length > 0 ? filtered : all;
      setVoices(list);
      if (!selectedVoiceUri && list[0]) {
        setSelectedVoiceUri(list[0].voiceURI);
      }
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      stopRequestedRef.current = true;
      window.speechSynthesis.cancel();
    };
  }, [docLanguage, selectedVoiceUri]);

  useEffect(() => {
    if (!rulerOn) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setRulerY((y) => Math.min(window.innerHeight - 60, y + 24));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setRulerY((y) => Math.max(60, y - 24));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [rulerOn]);

  const speakFrom = (idx: number) => {
    if (!("speechSynthesis" in window) || idx >= sentences.length) {
      setPlaying(false);
      setActiveSentenceIdx(null);
      return;
    }
    stopRequestedRef.current = false;
    setPlaying(true);
    setActiveSentenceIdx(idx);

    const utt = new SpeechSynthesisUtterance(sentences[idx].text);
    utt.rate = speed;
    const voice = voices.find((v) => v.voiceURI === selectedVoiceUri);
    if (voice) utt.voice = voice;

    utt.onend = () => {
      if (!stopRequestedRef.current) {
        speakFrom(idx + 1);
      }
    };
    utt.onerror = () => {
      setPlaying(false);
      setActiveSentenceIdx(null);
    };
    window.speechSynthesis.speak(utt);
  };

  const handlePlayToggle = () => {
    if (!("speechSynthesis" in window)) return;
    if (playing) {
      stopRequestedRef.current = true;
      window.speechSynthesis.cancel();
      setPlaying(false);
    } else {
      window.speechSynthesis.cancel();
      speakFrom(activeSentenceIdx ?? 0);
    }
  };

  const handleStop = () => {
    if (!("speechSynthesis" in window)) return;
    stopRequestedRef.current = true;
    window.speechSynthesis.cancel();
    setPlaying(false);
    setActiveSentenceIdx(null);
  };

  return (
    <div className="space-y-6">
      {/* Typography & Audio Controls */}
      <section
        aria-label="Reading and audio controls"
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <label className="space-y-1.5">
            <span className="font-semibold block">Font</span>
            <select
              value={fontFamily}
              onChange={(e) => setFontFamily(e.target.value as "lexend" | "sans")}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 min-h-[40px]"
            >
              <option value="lexend">Lexend (Accessible)</option>
              <option value="sans">System Sans</option>
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="font-semibold block">Size: {fontSize}px</span>
            <input
              type="range"
              min={15}
              max={26}
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value))}
              className="w-full accent-[var(--accent)]"
            />
          </label>

          <label className="space-y-1.5">
            <span className="font-semibold block">Line spacing: {lineHeight}</span>
            <input
              type="range"
              min={1.4}
              max={2.2}
              step={0.1}
              value={lineHeight}
              onChange={(e) => setLineHeight(Number(e.target.value))}
              className="w-full accent-[var(--accent)]"
            />
          </label>

          <label className="space-y-1.5">
            <span className="font-semibold block">
              Letter spacing: {letterSpacing}em
            </span>
            <input
              type="range"
              min={0}
              max={0.1}
              step={0.01}
              value={letterSpacing}
              onChange={(e) => setLetterSpacing(Number(e.target.value))}
              className="w-full accent-[var(--accent)]"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--border-subtle)]">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePlayToggle}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-medium text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] min-h-[40px]"
            >
              {playing ? (
                <>
                  <Pause className="w-4 h-4" aria-hidden="true" /> Pause
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" aria-hidden="true" /> Read Aloud
                </>
              )}
            </button>
            {activeSentenceIdx !== null && (
              <button
                type="button"
                onClick={handleStop}
                aria-label="Stop reading aloud"
                className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] px-3 py-2 text-xs min-h-[40px]"
              >
                <Square className="w-3.5 h-3.5" aria-hidden="true" /> Stop
              </button>
            )}

            <label className="inline-flex items-center gap-1.5 text-xs">
              <span>Speed:</span>
              <select
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1.5 min-h-[36px]"
              >
                <option value={0.85}>0.85x</option>
                <option value={1.0}>1.0x</option>
                <option value={1.25}>1.25x</option>
                <option value={1.5}>1.5x</option>
              </select>
            </label>

            {voices.length > 0 && (
              <select
                aria-label="Select voice"
                value={selectedVoiceUri}
                onChange={(e) => setSelectedVoiceUri(e.target.value)}
                className="max-w-[180px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1.5 text-xs min-h-[36px]"
              >
                {voices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-1.5 text-xs">
              <span>Width: {measureCh}ch</span>
              <input
                type="range"
                min={50}
                max={75}
                value={measureCh}
                onChange={(e) => setMeasureCh(Number(e.target.value))}
                className="w-20 accent-[var(--accent)]"
              />
            </label>

            <button
              type="button"
              aria-pressed={rulerOn}
              onClick={() => setRulerOn((r) => !r)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium min-h-[40px] ${
                rulerOn
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
                  : "border-[var(--border-subtle)] text-[var(--text-secondary)]"
              }`}
            >
              <Ruler className="w-4 h-4" aria-hidden="true" />
              Reading Ruler
            </button>
          </div>
        </div>
      </section>

      {/* Reading Canvas */}
      <div
        ref={containerRef}
        onMouseMove={(e) => {
          if (rulerOn) setRulerY(e.clientY);
        }}
        className="relative rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-10"
      >
        {rulerOn && (
          <div
            aria-hidden="true"
            style={{ top: `${rulerY - 22}px` }}
            className="pointer-events-none fixed inset-x-0 z-20 h-11 border-y-2 border-[var(--accent)] bg-[var(--accent)]/10"
          />
        )}

        <div
          style={{
            fontSize: `${fontSize}px`,
            lineHeight,
            letterSpacing: `${letterSpacing}em`,
            maxWidth: `${measureCh}ch`,
          }}
          className={`mx-auto text-left space-y-5 ${
            fontFamily === "lexend" ? "font-lexend" : ""
          }`}
        >
          {sentences.map((s, idx) => {
            const isActive = activeSentenceIdx === idx;
            const prevLabel = idx > 0 ? sentences[idx - 1].chunkLabel : null;
            return (
              <div key={idx} className="space-y-2">
                {s.chunkLabel !== prevLabel && (
                  <div className="pt-4 font-mono-code text-xs uppercase tracking-widest text-[var(--accent)]">
                    {s.chunkLabel}
                  </div>
                )}
                <p
                  className={`rounded-lg px-2 py-1 transition-colors ${
                    isActive ? "bg-[var(--accent-soft)] font-medium" : ""
                  }`}
                >
                  {s.text}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
