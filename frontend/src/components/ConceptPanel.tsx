import type { CardView, ConceptView, LectureDetail } from "../schemas";
import { masteryLevel } from "./mapLayout";
import { type Proof, SeeInSlide } from "./ProofView";

interface Props {
  lecture: LectureDetail;
  concept: ConceptView;
  pulse: boolean;
  onSelect: (id: string) => void;
  onProof: (p: Proof) => void;
}

// Details of the selected concept: definition, what it needs, and its flashcards.
export function ConceptPanel({ lecture, concept, pulse, onSelect, onProof }: Props) {
  const needs = lecture.links.filter((l) => l.from === concept.id).map((l) => lecture.concepts.find((c) => c.id === l.to)!);
  const level = masteryLevel(concept.mastery);
  return (
    <aside className="panel p-6 space-y-4" aria-live="polite">
      <div>
        <h3 className="font-editorial text-2xl font-semibold">{concept.name}</h3>
        <p className="text-sm muted flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: level.color }} aria-hidden="true" />
          {level.word}
          {pulse && " · review this next"}
        </p>
      </div>
      <p className="leading-relaxed">{concept.definition}</p>
      <SeeInSlide proof={{ idx: concept.sourceIdx, phrase: concept.phrase }} onOpen={onProof} />
      <NeedsFirst needs={needs} onSelect={onSelect} />
      <Questions cards={lecture.cards.filter((c) => c.conceptId === concept.id)} />
    </aside>
  );
}

// Buttons for the prerequisites. Clicking one moves the map to it.
function NeedsFirst({ needs, onSelect }: { needs: ConceptView[]; onSelect: (id: string) => void }) {
  if (needs.length === 0) return null;
  return (
    <div className="space-y-2">
      <h4 className="label-caps">Needs first</h4>
      <div className="flex flex-wrap gap-2">
        {needs.map((n) => (
          <button key={n.id} type="button" onClick={() => onSelect(n.id)} className="btn-secondary min-h-[36px] py-1.5">
            {n.name}
          </button>
        ))}
      </div>
    </div>
  );
}

// The questions of this concept's flashcards.
function Questions({ cards }: { cards: CardView[] }) {
  if (cards.length === 0) return null;
  return (
    <div className="space-y-2">
      <h4 className="label-caps">Flashcards</h4>
      <ul className="space-y-1 text-sm muted list-disc pl-5">
        {cards.map((c) => <li key={c.id}>{c.question}</li>)}
      </ul>
    </div>
  );
}
