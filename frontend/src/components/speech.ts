// Read-aloud with the browser's built-in voices (Web Speech API).
// English, French and Darija. Browsers rarely have a Darija voice, so for Darija we prefer an
// Arabic voice for Morocco, then any Arabic voice; if there is none we say so and never crash.
import { useEffect, useRef, useState } from "react";

export type SpeechLang = "en" | "fr" | "ary";
type Word = [number, number];

export const canSpeak = () => typeof window !== "undefined" && "speechSynthesis" in window;

/** Normalises a document language code ("en", "fr", "en-US", "ary") to one we can speak. */
export function toSpeechLang(code: string | undefined): SpeechLang {
  const c = (code ?? "en").toLowerCase();
  if (c.startsWith("fr")) return "fr";
  if (c.startsWith("ary") || c.startsWith("ar")) return "ary";
  return "en";
}

/** The best installed voice for a language, or null when the device has none. */
export function pickVoice(lang: SpeechLang): SpeechSynthesisVoice | null {
  if (!canSpeak()) return null;
  const voices = window.speechSynthesis.getVoices();
  const by = (prefix: string) => voices.filter((v) => v.lang.toLowerCase().replace("_", "-").startsWith(prefix));
  const order = lang === "ary" ? ["ar-ma", "ar"] : lang === "fr" ? ["fr-fr", "fr"] : ["en-us", "en-gb", "en"];
  for (const prefix of order) {
    const found = by(prefix);
    if (found.length) return found.find((v) => v.localService) ?? found[0];
  }
  return null;
}

/** Re-renders when the browser finishes loading its voices (they arrive asynchronously). */
export function useVoices(): number {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!canSpeak()) return;
    const bump = () => setVersion((v) => v + 1);
    bump();
    window.speechSynthesis.addEventListener("voiceschanged", bump);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", bump);
  }, []);
  return version;
}

/** Length of the word that starts at `index` (some browsers do not send charLength). */
function wordLength(text: string, index: number, given: number): number {
  return given || (text.slice(index).match(/^\S+/)?.[0].length ?? 0);
}

interface SpeakOptions {
  rate?: number;
  onWord?: (w: Word) => void;
  onEnd?: () => void;
}

/** Speaks one text. Returns false when there is no voice for the language (nothing happens). */
export function speakText(text: string, lang: SpeechLang, { rate = 1, onWord, onEnd }: SpeakOptions = {}): boolean {
  const voice = pickVoice(lang);
  if (!voice) return false;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = voice;
  utterance.lang = voice.lang;
  utterance.rate = rate;
  utterance.onboundary = (e) => {
    if (e.name === "word") onWord?.([e.charIndex, e.charIndex + wordLength(text, e.charIndex, e.charLength)]);
  };
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onEnd?.();
  window.speechSynthesis.speak(utterance);
  return true;
}

export function stopSpeaking() {
  if (canSpeak()) window.speechSynthesis.cancel();
}

/**
 * Reads a list of sentences one after another, tracking the sentence and word being spoken.
 * Pause keeps the place; Resume continues from the same sentence.
 */
export function useSpeech(sentences: string[], lang: SpeechLang, rate: number) {
  const [active, setActive] = useState<number | null>(null);
  const [word, setWord] = useState<Word | null>(null);
  const [playing, setPlaying] = useState(false);
  const run = useRef(0); // increases on every start/stop, so callbacks from an old run are ignored
  useEffect(() => () => stopSpeaking(), []);

  const speakFrom = (i: number, runId: number) => {
    if (runId !== run.current) return;
    if (i >= sentences.length) {
      setPlaying(false);
      setWord(null);
      setActive(null);
      return;
    }
    setActive(i);
    setWord(null);
    const ok = speakText(sentences[i], lang, {
      rate,
      onWord: (w) => runId === run.current && setWord(w),
      onEnd: () => speakFrom(i + 1, runId),
    });
    if (!ok) setPlaying(false);
  };

  const start = (from: number) => {
    stopSpeaking();
    const id = ++run.current;
    setPlaying(true);
    speakFrom(Math.max(0, Math.min(from, sentences.length - 1)), id);
  };
  const pause = () => {
    run.current++;
    stopSpeaking();
    setPlaying(false);
    setWord(null);
  };

  return {
    active,
    word: playing ? word : null,
    playing,
    toggle: () => (playing ? pause() : start(active ?? 0)),
    playFrom: start,
    step: (delta: number) => start((active ?? 0) + delta),
  };
}
