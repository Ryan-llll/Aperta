import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useComfort } from "../context/ComfortContext";
import type { Digest, Term } from "../schemas";
import { type Proof, SeeInSlide } from "./ProofView";
import { ReadAloud } from "./ReadAloud";
import type { SpeechLang } from "./speech";
import { Chunked, Sentences } from "./TextBlocks";

const LANGS: Array<{ id: SpeechLang; label: string; htmlLang: string }> = [
  { id: "en", label: "English", htmlLang: "en" },
  { id: "fr", label: "Français", htmlLang: "fr" },
  { id: "ary", label: "Darija", htmlLang: "ary-Latn" },
];

/** Accent- and case-insensitive match, so "eleve" finds "élevé". */
const normalize = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Text shaped by the student's comfort options: small parts, one sentence per line, or plain. */
function Readable({ text, className = "" }: { text: string; className?: string }) {
  const { on } = useComfort();
  if (on("chunks")) return <Chunked text={text} className={className} />;
  if (on("shortSentences")) return <Sentences text={text} className={className} />;
  return <p className={className}>{text}</p>;
}

/** Language Bridge: the Overview in three languages, then every key term in all three, each with a listen button. */
export function BridgeView({ digest, onProof }: { digest: Digest; onProof: (p: Proof) => void }) {
  const { on } = useComfort();
  const beside = on("translationsBeside");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(digest.terms[0]?.term ?? null);
  const results = useMemo(() => {
    const q = normalize(query.trim());
    if (!q) return digest.terms;
    return digest.terms.filter((t) => [t.term, t.simple, t.fr.term, t.fr.text, t.ary.term, t.ary.text].some((s) => normalize(s).includes(q)));
  }, [digest.terms, query]);
  const term = results.find((t) => t.term === selected) ?? results[0];

  return (
    <div className="space-y-10">
      <Overview digest={digest} />
      <section className="grid gap-6 lg:grid-cols-3 items-start" aria-labelledby="glossary-title">
        <div className="space-y-3">
          <h2 id="glossary-title" className="font-editorial text-2xl font-semibold">Key terms</h2>
          <label className="relative block">
            <span className="sr-only">Search key terms</span>
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 muted" aria-hidden="true" />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search" className="input pl-9" />
          </label>
          <ul className="space-y-1 max-h-[480px] overflow-y-auto pr-1">
            {results.map((t) => (
              <li key={t.term}>
                <button
                  type="button"
                  aria-pressed={t.term === term?.term}
                  onClick={() => setSelected(t.term)}
                  className={`w-full rounded-xl px-4 py-3 text-left min-h-[48px] transition-colors ${t.term === term?.term ? "bg-[var(--accent-soft)] font-bold" : "hover:bg-[var(--bg-subtle)]"}`}
                >
                  <span className="block">{t.term}</span>
                  {beside && (
                    <span className="block text-sm muted font-normal">
                      {t.fr.term} · {t.ary.term}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="lg:col-span-2">{term ? <TermDetail term={term} beside={beside} onProof={onProof} /> : <p className="panel p-6 muted">No match.</p>}</div>
      </section>
    </div>
  );
}

/** The lesson summary, highlighted, in English, French or Darija. */
function Overview({ digest }: { digest: Digest }) {
  const [lang, setLang] = useState<SpeechLang>("en");
  const text = lang === "fr" ? (digest.overviewFr ?? digest.overview) : lang === "ary" ? (digest.overviewAry ?? digest.overview) : digest.overview;
  return (
    <section aria-labelledby="overview-title" className="rounded-2xl border-2 border-[var(--accent)] bg-[var(--accent-soft)] p-6 sm:p-8 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="overview-title" className="font-editorial text-2xl font-semibold">Overview</h2>
        <div className="segmented" role="group" aria-label="Overview language">
          {LANGS.map((l) => (
            <button key={l.id} type="button" aria-pressed={lang === l.id} onClick={() => setLang(l.id)}>
              {l.label}
            </button>
          ))}
        </div>
      </div>
      <div key={lang} lang={LANGS.find((l) => l.id === lang)!.htmlLang} className="fade-up text-xl leading-relaxed max-w-[68ch]">
        <Readable text={text} />
      </div>
      <ReadAloud text={text} lang={lang} />
    </section>
  );
}

/** One term in English, French and Darija, each with its own listen button. */
function TermDetail({ term, beside, onProof }: { term: Term; beside: boolean; onProof: (p: Proof) => void }) {
  const blocks = [
    { lang: LANGS[0], title: term.term, text: term.simple },
    { lang: LANGS[1], title: term.fr.term, text: term.fr.text },
    { lang: LANGS[2], title: term.ary.term, text: term.ary.text },
  ];
  return (
    <article key={term.term} className="panel-raised p-6 sm:p-8 space-y-6 fade-up">
      <h3 className="font-editorial text-3xl font-semibold">{term.term}</h3>
      <div className={beside ? "grid gap-4 xl:grid-cols-3" : "space-y-4"}>
        {blocks.map((b) => (
          <section key={b.lang.id} lang={b.lang.htmlLang} className="rounded-2xl bg-[var(--bg-subtle)] p-5 space-y-2" aria-label={b.lang.label}>
            <p className="label-caps">{b.lang.label}</p>
            {b.lang.id !== "en" && <p className="text-xl font-bold">{b.title}</p>}
            <div className="text-lg leading-relaxed">
              <Readable text={b.text} />
            </div>
            {b.lang.id === "en" && term.example && <p className="muted">{term.example}</p>}
            <ReadAloud text={`${b.title}. ${b.text}`} lang={b.lang.id} />
          </section>
        ))}
      </div>
      <SeeInSlide proof={{ idx: term.sourceIdx, phrase: term.phrase ?? term.term }} onOpen={onProof} />
    </article>
  );
}
