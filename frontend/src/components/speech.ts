// Read-aloud with the browser's built-in voices (Web Speech API).
import { useRef, useState } from "react";

type Word = [number, number];

// Length of the word that starts at `index` (some browsers do not send it).
function wordLength(text: string, index: number, given: number): number {
  return given || (text.slice(index).match(/^\S+/)?.[0].length ?? 0);
}

// Speaks one sentence. Reports each word as it is spoken, and calls onEnd when done.
function speakSentence(text: string, language: string, onWord: (w: Word) => void, onEnd: () => void) {
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = language;
  utterance.onboundary = (e) => {
    if (e.name === "word") onWord([e.charIndex, e.charIndex + wordLength(text, e.charIndex, e.charLength)]);
  };
  utterance.onend = onEnd;
  window.speechSynthesis.speak(utterance);
}

// Reads a list of sentences aloud, one after another, and tracks the sentence and word being spoken.
export function useSpeech(sentences: string[], language: string) {
  const [active, setActive] = useState<number | null>(null);
  const [word, setWord] = useState<Word | null>(null);
  const [playing, setPlaying] = useState(false);
  const keepGoing = useRef(false);
  // Stops reading. The current sentence stays marked, so Play continues from it.
  const stop = () => {
    keepGoing.current = false;
    window.speechSynthesis.cancel();
    setPlaying(false);
  };
  // Speaks sentence i, then the next one, until the end or until stopped.
  const speakFrom = (i: number) => {
    if (i >= sentences.length || !keepGoing.current) return stop();
    setActive(i);
    speakSentence(sentences[i], language, setWord, () => speakFrom(i + 1));
  };
  // Starts reading from the current sentence.
  const play = () => {
    keepGoing.current = true;
    setPlaying(true);
    speakFrom(active ?? 0);
  };
  return { active, word: playing ? word : null, playing, toggle: playing ? stop : play };
}
