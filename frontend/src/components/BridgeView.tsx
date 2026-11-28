import { Volume2 } from "lucide-react";
import { useState } from "react";
import type { Digest, Term } from "../schemas";
import { type Proof, SeeInSlide } from "./ProofView";

// Reads text aloud with the browser's built-in voice.
function speak(text: string, lang: string) {
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;
  window.speechSynthesis.speak(utterance);
}

// One language block. Darija has no browser voice, so it has no listen button.
function LanguageBlock({ label, term, text, voice }: { label: string; term?: string; text: string; voice?: string }) {
  return (
    <div className="space-y-1 border-t border-[var(--border-subtle)] pt-4">
      <div className="flex items-center justify-between">
        <h4 className="label-caps">{label}</h4>
        {voice && "speechSynthesis" in window && (
          <button type="button" onClick={() => speak(term ? `${term}. ${text}` : text, voice)} aria-label={`Listen in ${label}`} className="rounded-lg p-2 muted hover:bg-[var(--bg-subtle)]">
            <Volume2 className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>
      {term && <p className="font-semibold">{term}</p>}
      <p className="muted leading-relaxed">{text}</p>
    </div>
  );
}

// The selected term in all three languages, with a link to the slide.
function TermDetail({ term, onProof }: { term: Term; onProof: (p: Proof) => void }) {
  return (
    <div className="panel p-6 space-y-4">
      <h3 className="font-editorial text-2xl font-semibold">{term.term}</h3>
      <LanguageBlock label="Simple English" text={term.simple} voice="en-US" />
      {term.example && <p className="text-sm muted">For example: {term.example}</p>}
      <LanguageBlock label="Français" term={term.fr.term} text={term.fr.text} voice="fr-FR" />
      <LanguageBlock label="Darija" term={term.ary.term} text={term.ary.text} />
      <SeeInSlide proof={{ idx: term.sourceIdx, phrase: term.phrase ?? term.term }} onOpen={onProof} />
    </div>
  );
}

// Language Bridge: a plain overview, then every key term in Simple English, French and Darija.
export function BridgeView({ digest, onProof }: { digest: Digest; onProof: (p: Proof) => void }) {
  const [selected, setSelected] = useState(0);
  const term = digest.terms[selected];
  return (
    <div className="space-y-8">
      <section className="max-w-[70ch] space-y-3">
        <p className="text-lg leading-relaxed">{digest.overview}</p>
        <ul className="list-disc pl-5 space-y-1 muted">
          {digest.keyTakeaways.map((t) => <li key={t}>{t}</li>)}
        </ul>
      </section>
      <section className="grid gap-6 lg:grid-cols-3 items-start">
        <TermList terms={digest.terms} selected={selected} onSelect={setSelected} />
        <div className="lg:col-span-2">
          {term ? <TermDetail term={term} onProof={onProof} /> : <p className="muted">No key terms in this set.</p>}
          <p className="mt-3 text-xs muted">Translations are written by AI. If something looks wrong, check with your teacher.</p>
        </div>
      </section>
    </div>
  );
}

// The list of key terms. The selected one is marked.
function TermList({ terms, selected, onSelect }: { terms: Term[]; selected: number; onSelect: (i: number) => void }) {
  return (
    <ul aria-label="Key terms" className="space-y-1">
      {terms.map((t, i) => (
        <li key={t.term}>
          <button
            type="button"
            aria-pressed={i === selected}
            onClick={() => onSelect(i)}
            className={`w-full rounded-xl px-4 py-3 text-left min-h-[44px] ${i === selected ? "bg-[var(--accent-soft)] font-semibold" : "hover:bg-[var(--bg-subtle)]"}`}
          >
            {t.term}
          </button>
        </li>
      ))}
    </ul>
  );
}
