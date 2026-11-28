import { Check, Copy, ExternalLink, Search, Volume2 } from "lucide-react";
import { useMemo, useState } from "react";
import {
  BRIDGE_LANG_LABELS,
  VERIFIED_BRIDGE_LANGS,
  type BridgeLangCode,
  type Chunk,
  type Digest,
} from "../schemas";

interface BridgeModeProps {
  digest: Digest;
  chunks: Chunk[];
  onOpenSource: (idx: number, term?: string) => void;
}

const SPEECH_LANG_MAP: Partial<Record<BridgeLangCode, string>> = {
  en: "en-US",
  fr: "fr-FR",
  es: "es-ES",
  de: "de-DE",
  pt: "pt-PT",
  ar: "ar-SA",
  // Moroccan Darija (ary) has no standard browser TTS voice -> text only
};

export function BridgeMode({ digest, chunks, onOpenSource }: BridgeModeProps) {
  const [query, setQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return digest.glossary;
    return digest.glossary.filter(
      (t) =>
        t.term.toLowerCase().includes(q) ||
        t.simpleExplanation.toLowerCase().includes(q) ||
        t.translations.some((tr) => tr.term.toLowerCase().includes(q))
    );
  }, [digest.glossary, query]);

  const activeTerm = filtered[selectedIdx] ?? filtered[0] ?? null;

  const speak = (text: string, langCode: string) => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(text);
    utt.lang = langCode;
    window.speechSynthesis.speak(utt);
  };

  const copyText = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  return (
    <div className="space-y-6">
      {/* Plain-Language Overview Card */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-widest text-[var(--accent)]">
            Plain-Language Overview
          </span>
          <p className="mt-2 text-base leading-relaxed max-w-[70ch]">
            {digest.overview}
          </p>
        </div>
        <div className="pt-3 border-t border-[var(--border-subtle)]">
          <h3 className="text-sm font-semibold mb-2">Key Takeaways</h3>
          <ul className="space-y-1.5 text-sm text-[var(--text-secondary)] list-disc pl-5 max-w-[70ch]">
            {digest.keyTakeaways.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* Master-Detail Glossary */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Searchable List */}
        <div className="lg:col-span-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
          <div className="relative">
            <Search
              className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelectedIdx(0);
              }}
              placeholder="Search key terms..."
              aria-label="Search glossary terms"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pl-9 pr-3 py-2.5 text-sm min-h-[44px]"
            />
          </div>

          <div role="listbox" aria-label="Glossary terms" className="space-y-1 max-h-[420px] overflow-y-auto">
            {filtered.length === 0 ? (
              <p className="text-sm text-[var(--text-secondary)] p-3">
                No matching terms found.
              </p>
            ) : (
              filtered.map((item, idx) => {
                const isSelected = activeTerm?.term === item.term;
                return (
                  <button
                    key={item.term}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => setSelectedIdx(idx)}
                    className={`w-full text-left rounded-xl px-3.5 py-3 text-sm min-h-[44px] transition-colors ${
                      isSelected
                        ? "bg-[var(--accent-soft)] text-[var(--text-primary)] font-semibold border border-[var(--border-subtle)]"
                        : "hover:bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span>{item.term}</span>
                      <span className="font-mono-code text-[11px] text-[var(--text-secondary)]">
                        {chunks[item.sourceIdx[0]]?.label ?? `Chunk ${item.sourceIdx[0] + 1}`}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Selected Term Detail */}
        <div className="lg:col-span-7 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
          {!activeTerm ? (
            <p className="text-sm text-[var(--text-secondary)]">
              Select a term to view its plain explanation and bridge translations.
            </p>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-editorial text-2xl font-semibold">
                    {activeTerm.term}
                  </h3>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {activeTerm.sourceIdx.map((idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => onOpenSource(idx, activeTerm.term)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-mono-code text-[var(--accent)] hover:underline min-h-[28px]"
                      >
                        <span>{chunks[idx]?.label ?? `Source ${idx + 1}`}</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {"speechSynthesis" in window && (
                    <button
                      type="button"
                      onClick={() =>
                        speak(
                          `${activeTerm.term}. ${activeTerm.simpleExplanation}`,
                          SPEECH_LANG_MAP[digest.docLanguage as BridgeLangCode] ?? "en-US"
                        )
                      }
                      aria-label={`Read ${activeTerm.term} aloud`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-3 py-2 text-xs font-medium hover:bg-[var(--bg-subtle)] min-h-[40px]"
                    >
                      <Volume2 className="w-4 h-4" aria-hidden="true" />
                      Speak
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      copyText("main", `${activeTerm.term}: ${activeTerm.simpleExplanation}`)
                    }
                    aria-label="Copy explanation"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-3 py-2 text-xs font-medium hover:bg-[var(--bg-subtle)] min-h-[40px]"
                  >
                    {copiedKey === "main" ? (
                      <Check className="w-4 h-4 text-[var(--success)]" aria-hidden="true" />
                    ) : (
                      <Copy className="w-4 h-4" aria-hidden="true" />
                    )}
                    {copiedKey === "main" ? "Copied" : "Copy"}
                  </button>
                </div>
              </div>

              <p className="text-base leading-relaxed max-w-[65ch]">
                {activeTerm.simpleExplanation}
              </p>

              {activeTerm.example && (
                <div className="rounded-xl bg-[var(--bg-subtle)] p-3.5 text-sm text-[var(--text-secondary)]">
                  <strong className="text-[var(--text-primary)]">Example: </strong>
                  {activeTerm.example}
                </div>
              )}

              {/* Bridge Language Translations */}
              {activeTerm.translations.length > 0 && (
                <div className="space-y-3 pt-3 border-t border-[var(--border-subtle)]">
                  <h4 className="text-xs font-semibold uppercase tracking-widest text-[var(--text-secondary)]">
                    Language Bridge
                  </h4>
                  <div className="grid grid-cols-1 gap-3">
                    {activeTerm.translations.map((tr) => {
                      const isVerified =
                        tr.verified ?? VERIFIED_BRIDGE_LANGS.has(tr.lang);
                      const speechLang = SPEECH_LANG_MAP[tr.lang];
                      return (
                        <div
                          key={tr.lang}
                          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold text-[var(--accent)]">
                                {BRIDGE_LANG_LABELS[tr.lang] ?? tr.lang}
                              </span>
                              {!isVerified && (
                                <span className="rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] text-[var(--text-secondary)]">
                                  Machine translated, not verified
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5">
                              {speechLang && "speechSynthesis" in window && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    speak(`${tr.term}. ${tr.explanation}`, speechLang)
                                  }
                                  aria-label={`Speak ${tr.lang} translation`}
                                  className="p-1.5 rounded-lg hover:bg-[var(--bg-subtle)] min-h-[32px] min-w-[32px] flex items-center justify-center"
                                >
                                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  copyText(tr.lang, `${tr.term}: ${tr.explanation}`)
                                }
                                aria-label={`Copy ${tr.lang} translation`}
                                className="p-1.5 rounded-lg hover:bg-[var(--bg-subtle)] min-h-[32px] min-w-[32px] flex items-center justify-center"
                              >
                                {copiedKey === tr.lang ? (
                                  <Check className="w-3.5 h-3.5 text-[var(--success)]" aria-hidden="true" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                )}
                              </button>
                            </div>
                          </div>

                          <p className="font-semibold text-sm">{tr.term}</p>
                          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                            {tr.explanation}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
