import { Volume2 } from "lucide-react";
import { type ReactNode, useState } from "react";
import { api } from "../api";
import { useComfort } from "../context/ComfortContext";
import { canSpeak, speakText, stopSpeaking } from "./speech";

/** The page title, its actions, and (with "Read aloud buttons" on) a Read aloud button. Never covers content. */
export function PageHeader({ title, children, className = "mb-10" }: { title: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <header className={`${className} flex flex-wrap items-center justify-between gap-4`}>
      <h1 className="font-editorial text-4xl font-semibold leading-tight flex flex-wrap items-center gap-3">{title}</h1>
      <div className="flex flex-wrap items-center gap-3">
        {children}
        <ReadPageButton />
      </div>
    </header>
  );
}

/** Reads the selected text, or the whole page if nothing is selected. Shown only with "Read aloud buttons" on. */
export function ReadPageButton() {
  const { on } = useComfort();
  const [speaking, setSpeaking] = useState(false);
  if (!on("readAloud") || !canSpeak()) return null;
  const toggle = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    const selected = window.getSelection()?.toString().trim();
    const text = selected || document.getElementById("main")?.innerText || "";
    stopSpeaking();
    const started = speakText(text.slice(0, 4000), "en", { onEnd: () => setSpeaking(false) });
    setSpeaking(started);
    if (started) void api.usage("listen");
  };
  return (
    <button type="button" onClick={toggle} aria-pressed={speaking} className="btn-secondary">
      <Volume2 className="w-4 h-4" aria-hidden="true" /> {speaking ? "Stop" : "Read aloud"}
    </button>
  );
}
