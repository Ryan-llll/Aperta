import { Square, Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "../api";
import { canSpeak, pickVoice, type SpeechLang, speakText, stopSpeaking, useVoices } from "./speech";

const LANG_NAME: Record<SpeechLang, string> = { en: "English", fr: "French", ary: "Darija" };

/**
 * A listen button for one piece of text. If the device has no voice for the language, it shows
 * one friendly line instead and the text stays readable.
 */
export function ReadAloud({ text, lang, label = "Listen", compact = false }: { text: string; lang: SpeechLang; label?: string; compact?: boolean }) {
  useVoices();
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => () => {
    if (speaking) stopSpeaking();
  }, [speaking]);
  if (!canSpeak() || !pickVoice(lang)) {
    return <span className="text-sm muted">No voice available for this language on this device</span>;
  }
  const toggle = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    stopSpeaking();
    const started = speakText(text, lang, { onEnd: () => setSpeaking(false) });
    setSpeaking(started);
    if (started) void api.usage("listen");
  };
  const Icon = speaking ? Square : Volume2;
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={speaking}
      aria-label={`${speaking ? "Stop" : label} (${LANG_NAME[lang]})`}
      className={compact ? "icon-btn" : "btn-secondary min-h-[40px] py-2"}
    >
      <Icon className="w-4 h-4" aria-hidden="true" />
      {!compact && (speaking ? "Stop" : label)}
    </button>
  );
}
