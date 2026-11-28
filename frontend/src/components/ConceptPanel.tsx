import { useComfort } from "../context/ComfortContext";
import type { CardView, ConceptView, LectureDetail } from "../schemas";
import { conceptState, StateIcon, StateLabel } from "./IdeaState";
import { type Proof, SeeInSlide } from "./ProofView";
import { ReadAloud } from "./ReadAloud";
import { toSpeechLang } from "./speech";
import { Chunked, Sentences } from "./TextBlocks";

interface Props {
  lecture: LectureDetail;
  concept: ConceptView;
  pulse: boolean;
  onSelect: (id: string) => void;
  onProof: (p: Proof) => void;
}

/** The selected idea: how well it is known, a plain definition, what it needs, its cards, and the slide. */
export function ConceptPanel({ lecture, concept, pulse, onSelect, onProof }: Props) {
  const { on } = useComfort();
  const byId = (id: string) => lecture.concepts.find((c) => c.id === id)!;
  const needs = lecture.links.filter((l) => l.from === concept.id).map((l) => byId(l.to));
  return (
    <aside key={concept.id} className="panel-raised p-6 space-y-5 fade-up lg:sticky lg:top-4" aria-live="polite" aria-label={`About ${concept.name}`}>
      <div className="space-y-2">
        <h3 className="font-editorial text-2xl font-semibold">{concept.name}</h3>
        <StateLabel p={concept.mastery} />
        {pulse && <p className="font-bold text-[var(--mastery-low)]">Review this first</p>}
      </div>
      <div className="text-lg leading-relaxed">
        {on("chunks") ? <Chunked text={concept.definition} /> : on("shortSentences") ? <Sentences text={concept.definition} /> : <p>{concept.definition}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {on("readAloud") && <ReadAloud text={concept.definition} lang={toSpeechLang(lecture.digest?.docLanguage)} />}
        <SeeInSlide proof={{ idx: concept.sourceIdx, phrase: concept.phrase }} onOpen={onProof} />
      </div>
      <IdeaList title="Learn first" concepts={needs} onSelect={onSelect} />
      <Cards cards={lecture.cards.filter((c) => c.conceptId === concept.id)} />
    </aside>
  );
}

/** Buttons for related ideas. Clicking one moves the map to it. */
function IdeaList({ title, concepts, onSelect }: { title: string; concepts: ConceptView[]; onSelect: (id: string) => void }) {
  if (concepts.length === 0) return null;
  return (
    <div className="space-y-2">
      <h4 className="font-bold">{title}</h4>
      <div className="flex flex-wrap gap-2">
        {concepts.map((c) => (
          <button key={c.id} type="button" onClick={() => onSelect(c.id)} className="btn-secondary min-h-[40px] py-1.5 gap-2" aria-label={`${c.name}: ${conceptState(c.mastery).word}`}>
            <StateIcon state={conceptState(c.mastery).key} />
            {c.name}
          </button>
        ))}
      </div>
    </div>
  );
}

/** This idea's flashcards. */
function Cards({ cards }: { cards: CardView[] }) {
  if (cards.length === 0) return null;
  return (
    <div className="space-y-2">
      <h4 className="font-bold">Flashcards</h4>
      <ul className="space-y-2">
        {cards.map((c) => (
          <li key={c.id} className="rounded-xl bg-[var(--bg-subtle)] px-3 py-2">
            {c.question}
          </li>
        ))}
      </ul>
    </div>
  );
}
