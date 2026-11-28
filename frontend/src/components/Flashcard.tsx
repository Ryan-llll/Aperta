import { useCallback, useEffect, useRef, useState } from "react";
import { api, type NextCard } from "../api";
import { useApp } from "../context/AppContext";
import type { CardReason, LectureDetail, ReviewRating } from "../schemas";
import { type Proof, SeeInSlide } from "./ProofView";

const RATINGS: Array<{ rating: ReviewRating; label: string }> = [
  { rating: 1, label: "Again" },
  { rating: 2, label: "Hard" },
  { rating: 3, label: "Good" },
  { rating: 4, label: "Easy" },
];

// Loads cards one by one and saves each answer. The backend decides what comes next.
function useFlashcards(lectureId: string) {
  const [next, setNext] = useState<NextCard | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [sinceBreak, setSinceBreak] = useState(0);
  const shownAt = useRef(Date.now());
  // Asks the scheduler for the next card.
  const load = useCallback(async () => {
    setRevealed(false);
    setNext(await api.nextCard(lectureId));
    shownAt.current = Date.now();
  }, [lectureId]);
  useEffect(() => {
    void load();
  }, [load]);
  // Saves the answer, then loads the next card (maybe a prerequisite the backend put first).
  const rate = async (rating: ReviewRating) => {
    if (!next?.card || !revealed) return;
    await api.review(next.card.id, rating, next.armKey, Date.now() - shownAt.current);
    setSinceBreak((n) => n + 1);
    await load();
  };
  return { next, revealed, reveal: () => setRevealed(true), rate, sinceBreak, endBreak: () => setSinceBreak(0) };
}

// Space shows the answer, keys 1 to 4 rate it.
function useCardKeys(canReveal: boolean, canRate: boolean, reveal: () => void, rate: (r: ReviewRating) => void) {
  useEffect(() => {
    // Handles one key press.
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Space" && canReveal) {
        e.preventDefault();
        reveal();
      } else if (canRate && ["1", "2", "3", "4"].includes(e.key)) {
        rate(Number(e.key) as ReviewRating);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canReveal, canRate, reveal, rate]);
}

// Flashcards, one at a time, with a short break after each session.
export function Flashcard({ lecture, onProof }: { lecture: LectureDetail; onProof: (p: Proof) => void }) {
  const { user } = useApp();
  const sessionSize = user?.supportPrefs.includes("focus") ? 5 : 10;
  const cards = useFlashcards(lecture.id);
  // Rates the card without waiting for the save.
  const rate = (r: ReviewRating) => void cards.rate(r);
  useCardKeys(!cards.revealed && !!cards.next?.card, cards.revealed, cards.reveal, rate);

  if (!cards.next) return <p className="muted">Loading...</p>;
  if (!cards.next.card) return <Message title="All caught up" text="Cards come back right before you would forget them." />;
  if (cards.sinceBreak >= sessionSize) {
    return <Message title="Time for a short break" text="Short sessions help memory stick." action={cards.endBreak} />;
  }
  return <CardFace next={cards.next} revealed={cards.revealed} onReveal={cards.reveal} onRate={rate} onProof={onProof} />;
}

interface FaceProps {
  next: Extract<NextCard, { card: object }>;
  revealed: boolean;
  onReveal: () => void;
  onRate: (rating: ReviewRating) => void;
  onProof: (p: Proof) => void;
}

// The card itself. The layout follows the format the bandit picked (full, recall first, minimal).
function CardFace({ next, revealed, onReveal, onRate, onProof }: FaceProps) {
  const { card, armKey, reason } = next;
  const hideBullets = armKey === "recall_first" && !revealed;
  const bullets = hideBullets ? [] : armKey === "minimal" ? card.bullets.slice(0, 1) : card.bullets;
  return (
    <article className="panel mx-auto max-w-2xl p-6 sm:p-8 space-y-5">
      <p className="text-sm muted">
        <span className="sr-only">Why this card: </span>
        <WhyThisCard reason={reason} />
      </p>
      <h3 className="font-editorial text-2xl font-semibold">{card.heading}</h3>
      {bullets.length > 0 && <ul className="list-disc pl-5 space-y-1 muted">{bullets.map((b) => <li key={b}>{b}</li>)}</ul>}
      <p className="text-lg font-medium">{card.question}</p>
      {revealed ? (
        <Answer answer={card.answer} onRate={onRate} />
      ) : (
        <button type="button" onClick={onReveal} className="btn-primary w-full">Show answer (Space)</button>
      )}
      <SeeInSlide proof={{ idx: card.sourceIdx, phrase: card.phrase }} onOpen={onProof} />
    </article>
  );
}

// "Why this card?" in one short sentence.
function WhyThisCard({ reason }: { reason: CardReason }) {
  if (reason.kind === "root") {
    return <>Review first: you missed <em>{reason.missed}</em>, which needs <em>{reason.concept}</em>.</>;
  }
  const text = { new: "New card. Basics come first.", hard: "You found this hard last time.", due: "Due today." };
  return <>{text[reason.kind]}</>;
}

// The answer and the four rating buttons.
function Answer({ answer, onRate }: { answer: string; onRate: (rating: ReviewRating) => void }) {
  return (
    <div className="space-y-4 border-t border-[var(--border-subtle)] pt-4">
      <p className="text-lg leading-relaxed">{answer}</p>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {RATINGS.map(({ rating, label }) => (
          <button key={rating} type="button" onClick={() => onRate(rating)} className="btn-secondary">
            {label} <kbd className="text-xs muted">{rating}</kbd>
          </button>
        ))}
      </div>
    </div>
  );
}

// A calm full-card message, with an optional "Keep going" button.
function Message({ title, text, action }: { title: string; text: string; action?: () => void }) {
  return (
    <div className="panel mx-auto max-w-xl p-8 text-center space-y-3">
      <h3 className="font-editorial text-2xl font-semibold">{title}</h3>
      <p className="muted">{text}</p>
      {action && <button type="button" onClick={action} className="btn-primary">Keep going</button>}
    </div>
  );
}
