import { CheckCircle2, Coffee, ExternalLink, Eye, Sparkles } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api";
import type { ArmKey, CardView, Chunk, ReviewRating } from "../schemas";

interface FlashcardsModeProps {
  lectureId: string;
  chunks: Chunk[];
  onOpenSource: (idx: number) => void;
}

const SESSION_CAP = 5;

const RATINGS: Array<{ rating: ReviewRating; label: string; keyHint: string }> = [
  { rating: 1, label: "Again", keyHint: "1" },
  { rating: 2, label: "Hard", keyHint: "2" },
  { rating: 3, label: "Good", keyHint: "3" },
  { rating: 4, label: "Easy", keyHint: "4" },
];

export function FlashcardsMode({ lectureId, chunks, onOpenSource }: FlashcardsModeProps) {
  const [card, setCard] = useState<CardView | null>(null);
  const [armKey, setArmKey] = useState<ArmKey>("full");
  const [revealed, setRevealed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [reviewedCount, setReviewedCount] = useState(0);
  const [onBreak, setOnBreak] = useState(false);
  const shownAtRef = useRef<number>(Date.now());

  const loadNext = useCallback(async () => {
    setLoading(true);
    setRevealed(false);
    try {
      const res = await api.getNextReview(lectureId);
      setCard(res.card);
      setArmKey(res.armKey ?? "full");
      shownAtRef.current = Date.now();
    } finally {
      setLoading(false);
    }
  }, [lectureId]);

  useEffect(() => {
    void loadNext();
  }, [loadNext]);

  const handleRate = useCallback(
    async (rating: ReviewRating) => {
      if (!card || !revealed) return;
      const ms = Math.max(0, Date.now() - shownAtRef.current);
      await api.submitReview(card.id, rating, armKey, ms);
      const nextCount = reviewedCount + 1;
      setReviewedCount(nextCount);
      if (nextCount % SESSION_CAP === 0) {
        setOnBreak(true);
      } else {
        void loadNext();
      }
    },
    [armKey, card, loadNext, revealed, reviewedCount]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (onBreak || !card) return;
      if (e.code === "Space" && !revealed) {
        e.preventDefault();
        setRevealed(true);
      } else if (revealed && ["1", "2", "3", "4"].includes(e.key)) {
        e.preventDefault();
        void handleRate(Number(e.key) as ReviewRating);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [card, handleRate, onBreak, revealed]);

  if (loading) {
    return (
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-secondary)]">
        Loading next card...
      </div>
    );
  }

  if (onBreak) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
          <Coffee className="w-6 h-6" aria-hidden="true" />
        </div>
        <h3 className="font-editorial text-2xl font-semibold">
          5 cards done — take a breath
        </h3>
        <p className="text-sm text-[var(--text-secondary)]">
          Short, steady sessions help memory stick without overload.
        </p>
        <button
          type="button"
          onClick={() => {
            setOnBreak(false);
            void loadNext();
          }}
          className="inline-flex items-center justify-center rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] min-h-[44px]"
        >
          Continue 5 more cards
        </button>
      </div>
    );
  }

  if (!card) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center space-y-3">
        <CheckCircle2 className="w-10 h-10 text-[var(--success)] mx-auto" aria-hidden="true" />
        <h3 className="font-editorial text-2xl font-semibold">
          All caught up for now
        </h3>
        <p className="text-sm text-[var(--text-secondary)]">
          Your SM-2 schedule will bring cards back right before you forget them.
        </p>
      </div>
    );
  }

  const bulletsToShow =
    armKey === "minimal"
      ? card.bullets.slice(0, 1)
      : armKey === "recall_first" && !revealed
        ? []
        : card.bullets.slice(0, 3);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
        <span>
          Session progress: {reviewedCount % SESSION_CAP} / {SESSION_CAP}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-2.5 py-1 font-mono-code">
          <Sparkles className="w-3 h-3 text-[var(--accent)]" aria-hidden="true" />
          Adaptive format: {armKey}
        </span>
      </div>

      <article className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-6 shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-editorial text-2xl font-semibold">{card.heading}</h3>
          {card.sourceIdx[0] !== undefined && (
            <button
              type="button"
              onClick={() => onOpenSource(card.sourceIdx[0])}
              className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-mono-code text-[var(--accent)] hover:underline shrink-0"
            >
              <span>{chunks[card.sourceIdx[0]]?.label ?? "Source"}</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </button>
          )}
        </div>

        {bulletsToShow.length > 0 && (
          <ul className="space-y-2 text-sm text-[var(--text-secondary)] list-disc pl-5">
            {bulletsToShow.map((b, i) => (
              <li key={i}>{b}</li>
            ))}
          </ul>
        )}

        <div className="rounded-xl bg-[var(--bg-subtle)] p-4">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-[var(--text-secondary)]">
            Recall Check
          </span>
          <p className="mt-1 text-base font-medium">{card.question}</p>
        </div>

        {!revealed ? (
          <button
            type="button"
            onClick={() => setRevealed(true)}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-3 text-sm font-medium text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] min-h-[48px]"
          >
            <Eye className="w-4 h-4" aria-hidden="true" />
            Reveal Answer (Space)
          </button>
        ) : (
          <div className="space-y-5 pt-2 border-t border-[var(--border-subtle)]">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-widest text-[var(--success)]">
                Answer
              </span>
              <p className="mt-1 text-base leading-relaxed">{card.answer}</p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {RATINGS.map(({ rating, label, keyHint }) => (
                <button
                  key={rating}
                  type="button"
                  onClick={() => void handleRate(rating)}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm font-medium hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] min-h-[44px] flex items-center justify-center gap-1.5"
                >
                  <span>{label}</span>
                  <kbd className="font-mono-code text-[11px] opacity-60">[{keyHint}]</kbd>
                </button>
              ))}
            </div>
          </div>
        )}
      </article>
    </div>
  );
}
