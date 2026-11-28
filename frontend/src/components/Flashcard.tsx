import { Check, Coffee, Eye, Info, Maximize, Minimize, RotateCcw, Timer } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { useComfort } from "../context/ComfortContext";
import { useToast } from "../context/ToastContext";
import { relativeDay, seconds, useLoad } from "../hooks";
import type { CardReason, LectureDetail, NextCard, Outcome, ReviewResult } from "../schemas";
import { type Proof, SeeInSlide } from "./ProofView";
import { ReadAloud } from "./ReadAloud";
import { toSpeechLang } from "./speech";
import { Sentences } from "./TextBlocks";

type Answered = { outcome: Outcome; result: ReviewResult; heading: string };
type Phase = "study" | "ask-break" | "break" | "summary";

const BREAK_AFTER_MISSES = 3;
const BREAK_AFTER_MS = 10 * 60 * 1000;
const BREAK_LENGTH_S = 120;

/** "in 3 days", "tomorrow". */
function againText(days: number): string {
  if (days <= 1) return "tomorrow";
  if (days < 14) return `in ${Math.round(days)} days`;
  if (days < 60) return `in ${Math.round(days / 7)} weeks`;
  return `in ${Math.round(days / 30)} months`;
}

/** One friendly line after an answer, e.g. "Good. You will see this again in 3 days." */
function resultText(a: Answered): string {
  const lead = a.result.rating === 4 ? "Great." : a.result.rating === 1 ? "No problem." : "Good.";
  const when = `You will see this again ${againText(a.result.intervalDays)}.`;
  const root = a.result.rootCause ? ` First, a quick look at ${a.result.rootCause.name}.` : "";
  return `${lead} ${when}${root}`;
}

/** What a session found: cards, how many were "Got it", ideas that need work, next review. */
function summarise(answers: Answered[]) {
  const latest = new Map<string, number>();
  const weak = new Set<string>();
  for (const { result } of answers) {
    if (result.mastery) latest.set(result.mastery.name, result.mastery.p);
    if (result.rootCause) weak.add(result.rootCause.name);
  }
  latest.forEach((p, name) => p < 0.5 && weak.add(name));
  return {
    reviewed: answers.length,
    got: answers.filter((a) => a.outcome === "got").length,
    weak: [...weak],
    nextDue: answers.map((a) => a.result.nextDueAt).sort()[0] ?? null,
  };
}

/** The study session: loads cards, times answers, records them, decides when to offer a break. */
function useSession(lectureId: string, sessionSize: number, breakReminders: boolean, onChanged: () => void) {
  const toast = useToast();
  const [next, setNext] = useState<NextCard | null>(null);
  const [revealedAt, setRevealedAt] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Answered[]>([]);
  const [missStreak, setMissStreak] = useState(0);
  const [phase, setPhase] = useState<Phase>("study");
  const [saving, setSaving] = useState(false);
  const shownAt = useRef(Date.now());
  const sinceBreak = useRef(Date.now());

  const load = useCallback(async () => {
    setRevealedAt(null);
    try {
      setNext(await api.nextCard(lectureId));
    } catch (err) {
      toast((err as Error).message, "error");
    }
    shownAt.current = Date.now();
  }, [lectureId, toast]);
  useEffect(() => {
    void load();
  }, [load]);

  const answer = async (outcome: Outcome) => {
    if (!next?.card || revealedAt === null || saving) return;
    setSaving(true);
    try {
      // Response time = time to recall (until "Show answer"); the server turns it into a grade.
      const result = await api.review(next.card.id, outcome, next.armKey, revealedAt - shownAt.current);
      const all = [...answers, { outcome, result, heading: next.card.heading }];
      const streak = outcome === "notyet" ? missStreak + 1 : 0;
      setAnswers(all);
      setMissStreak(streak);
      onChanged();
      window.dispatchEvent(new Event("aperta:reviewed"));
      if (all.length % sessionSize === 0) setPhase("summary");
      else if (streak >= BREAK_AFTER_MISSES || (breakReminders && Date.now() - sinceBreak.current > BREAK_AFTER_MS)) setPhase("ask-break");
      await load();
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setSaving(false);
    }
  };

  const resume = () => {
    setMissStreak(0);
    sinceBreak.current = Date.now();
    shownAt.current = Date.now();
    setPhase("study");
  };

  return { next, revealedAt, shownAt: shownAt.current, reveal: () => setRevealedAt((t) => t ?? Date.now()), answer, answers, phase, setPhase, resume };
}

/** Space shows the answer, Y = Got it, N = Not yet. Ignored while typing or with modifier keys. */
function useCardKeys(enabled: boolean, revealed: boolean, reveal: () => void, answer: (o: Outcome) => void) {
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest("input, textarea, select, [contenteditable], [role=dialog]:not([data-focus-mode])") || e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (e.code === "Space" && !revealed) {
        e.preventDefault();
        reveal();
      } else if (revealed && (key === "y" || key === "n")) {
        e.preventDefault();
        answer(key === "y" ? "got" : "notyet");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
}

/**
 * Focus mode: the card fills the whole screen (real fullscreen when the browser allows it,
 * otherwise a layer over the whole window). Esc leaves it.
 */
function FocusLayer({ onExit, children }: { onExit: () => void; children: ReactNode }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = layer.current;
    el?.requestFullscreen?.().catch(() => undefined);
    const onFs = () => !document.fullscreenElement && onExit();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onExit();
    document.addEventListener("fullscreenchange", onFs);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("fullscreenchange", onFs);
      window.removeEventListener("keydown", onKey);
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    };
  }, [onExit]);
  return (
    <div ref={layer} role="dialog" aria-modal="true" aria-label="Focus mode" data-focus-mode className="fixed inset-0 z-[80] overflow-y-auto bg-[var(--bg-canvas)] text-[var(--text-primary)] px-4 py-8 sm:py-14">
      <button type="button" onClick={onExit} className="icon-btn absolute right-4 top-4" aria-label="Leave Focus mode (Esc)">
        <Minimize className="w-5 h-5" aria-hidden="true" />
      </button>
      <div className="mx-auto max-w-2xl">{children}</div>
    </div>
  );
}

interface Props {
  lecture: LectureDetail;
  onProof: (p: Proof) => void;
  onChanged: () => void;
}

/** Flashcards: question, "Show answer", then "Got it" or "Not yet". */
export function Flashcard({ lecture, onProof, onChanged }: Props) {
  const { on } = useComfort();
  const [params, setParams] = useSearchParams();
  // Session length comes from the student's own answers (Learning profile); "Short study sessions" caps it at 8.
  const { data: profile } = useLoad(() => api.insights());
  const learned = profile && !profile.sample ? profile.stats.session?.cards : undefined;
  const sessionSize = Math.min(on("shortSessions") ? 8 : 15, learned ?? 12);
  const s = useSession(lecture.id, sessionSize, on("breaks"), onChanged);
  const [focus, setFocus] = useState(params.get("focus") === "1");
  const exitFocus = useCallback(() => {
    setFocus(false);
    if (params.get("focus")) {
      params.delete("focus");
      setParams(params, { replace: true });
    }
  }, [params, setParams]);
  const studying = s.phase === "study" && !!s.next?.card;
  useCardKeys(studying, s.revealedAt !== null, s.reveal, (o) => void s.answer(o));

  if (!s.next) return <div className="panel mx-auto max-w-2xl h-80 skeleton" aria-label="Loading card" role="status" />;
  const inSession = s.answers.length % sessionSize;
  const total = Math.min(sessionSize, inSession + s.next.dueLeft);

  let body: ReactNode;
  if (s.phase === "break") body = <BreakScreen onDone={s.resume} />;
  else if (s.phase === "ask-break") body = <AskBreak onBreak={() => s.setPhase("break")} onKeepGoing={s.resume} />;
  else if (s.phase === "summary" || (!s.next.card && s.answers.length > 0)) {
    body = <SessionSummary answers={s.answers.slice(-(inSession || sessionSize))} dueLeft={s.next.dueLeft} onContinue={() => s.setPhase("study")} />;
  } else if (!s.next.card) body = <CaughtUp lecture={lecture} />;
  else {
    body = (
      <div className="space-y-4">
        <SessionBar done={inSession} total={total} last={on("shortSessions") && inSession === total - 1} />
        {!focus && s.answers.length > 0 && inSession > 0 && <ResultLine last={s.answers[s.answers.length - 1]} />}
        <CardFace next={s.next} lang={toSpeechLang(lecture.digest?.docLanguage)} shownAt={s.shownAt} revealedAt={s.revealedAt} focus={focus} onReveal={s.reveal} onAnswer={(o) => void s.answer(o)} onProof={onProof} />
      </div>
    );
  }

  if (focus) return <FocusLayer onExit={exitFocus}>{body}</FocusLayer>;
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {studying && (
        <div className="flex justify-end">
          <button type="button" onClick={() => setFocus(true)} className={on("focusMode") ? "btn-primary" : "btn-secondary"}>
            <Maximize className="w-4 h-4" aria-hidden="true" /> {on("focusMode") ? "Try Focus mode" : "Focus"}
          </button>
        </div>
      )}
      {body}
    </div>
  );
}

/** A thin progress bar for the session, with a clear "Last card". */
function SessionBar({ done, total, last }: { done: number; total: number; last: boolean }) {
  const p = total === 0 ? 0 : Math.round((done / total) * 100);
  return (
    <div className="flex items-center gap-3">
      <div role="progressbar" aria-label="Cards done in this session" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-valuetext={`${done} of ${total} cards done`} className="h-1.5 flex-1 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
        <div className="h-full rounded-full bg-[var(--accent)] transition-all duration-300" style={{ width: `${p}%` }} />
      </div>
      <span className="text-sm muted tabular-nums">{last ? "Last card" : `${done} of ${total}`}</span>
    </div>
  );
}

function ResultLine({ last }: { last: Answered }) {
  const got = last.outcome === "got";
  return (
    <p role="status" key={last.result.nextDueAt + last.heading} className="fade-up flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
      {got ? <Check className="h-4 w-4 shrink-0 text-[var(--success)]" aria-hidden="true" /> : <RotateCcw className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />}
      {resultText(last)}
    </p>
  );
}

/** "Why this card?" in one short sentence. */
function WhyThisCard({ reason }: { reason: CardReason }) {
  if (reason.kind === "root") return <>Review first: {reason.concept} helps with {reason.missed}.</>;
  const text = { new: "New card.", hard: "This was hard last time.", due: "Time to review this one." };
  return <>{text[reason.kind]}</>;
}

/** Counts up while the student thinks; stops when the answer is shown. */
function CardTimer({ shownAt, revealedAt }: { shownAt: number; revealedAt: number | null }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (revealedAt !== null) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [revealedAt, shownAt]);
  return (
    <span className="chip tabular-nums" aria-hidden="true">
      <Timer className="h-3.5 w-3.5" /> {seconds(Math.max(0, (revealedAt ?? now) - shownAt))}
    </span>
  );
}

interface FaceProps {
  next: Extract<NextCard, { card: object }>;
  lang: ReturnType<typeof toSpeechLang>;
  shownAt: number;
  revealedAt: number | null;
  focus: boolean;
  onReveal: () => void;
  onAnswer: (o: Outcome) => void;
  onProof: (p: Proof) => void;
}

/** The card: a calm question, then the answer in its own highlighted panel and two big buttons. */
function CardFace({ next, lang, shownAt, revealedAt, focus, onReveal, onAnswer, onProof }: FaceProps) {
  const { on } = useComfort();
  const { card, armKey, reason } = next;
  const revealed = revealedAt !== null;
  const hide = armKey === "recall_first" && !revealed;
  const bullets = hide || focus ? [] : armKey === "minimal" ? card.bullets.slice(0, 1) : card.bullets;
  return (
    <article key={card.id} className="panel-raised fade-up space-y-6 p-6 sm:p-8" aria-labelledby={`q-${card.id}`}>
      {!focus && (
        <div className="flex items-start justify-between gap-3">
          <p className="muted flex items-start gap-2">
            <Info className="w-4 h-4 mt-1 shrink-0 text-[var(--accent)]" aria-hidden="true" />
            <span>
              <span className="sr-only">Why this card: </span>
              <WhyThisCard reason={reason} />
            </span>
          </p>
          <CardTimer shownAt={shownAt} revealedAt={revealedAt} />
        </div>
      )}
      <div className="space-y-3">
        {bullets.length > 0 && <ul className="list-disc pl-5 space-y-1 muted">{bullets.map((b) => <li key={b}>{b}</li>)}</ul>}
        <p id={`q-${card.id}`} className="font-editorial text-2xl sm:text-3xl font-semibold leading-snug">
          {card.question}
        </p>
        {on("readAloud") && <ReadAloud text={card.question} lang={lang} compact />}
      </div>
      {revealed ? (
        <div className="space-y-5 fade-up">
          <section aria-label="Answer" className="answer-panel mt-2 rounded-2xl px-6 py-6 sm:px-8 space-y-2 shadow-sm">
            <p className="label-caps answer-label">Answer</p>
            <div className="text-2xl sm:text-[1.7rem] leading-snug font-bold" aria-live="polite">
              {on("shortSentences") ? <Sentences text={card.answer} /> : card.answer}
            </div>
          </section>
          {on("readAloud") && (
            <div className="flex justify-end">
              <ReadAloud text={card.answer} lang={lang} label="Listen to the answer" />
            </div>
          )}
          <AnswerButtons onAnswer={onAnswer} />
        </div>
      ) : (
        <button type="button" onClick={onReveal} className="btn-primary w-full min-h-[56px] text-lg">
          <Eye className="w-5 h-5" aria-hidden="true" /> Show answer <kbd aria-hidden="true" className="ml-1 border-white/40 text-inherit">Space</kbd>
        </button>
      )}
      {!focus && <SeeInSlide proof={{ idx: card.sourceIdx, phrase: card.phrase }} onOpen={onProof} />}
    </article>
  );
}

/** Two large buttons. "Got it" gets the keyboard focus. */
function AnswerButtons({ onAnswer }: { onAnswer: (o: Outcome) => void }) {
  const got = useRef<HTMLButtonElement>(null);
  useEffect(() => got.current?.focus({ preventScroll: true }), []);
  return (
    <div className="grid grid-cols-2 gap-3" role="group" aria-label="Did you know it?">
      <button type="button" onClick={() => onAnswer("notyet")} className="btn-secondary min-h-[64px] text-lg">
        Not yet <kbd aria-hidden="true">N</kbd>
      </button>
      <button ref={got} type="button" onClick={() => onAnswer("got")} className="btn-primary min-h-[64px] text-lg">
        <Check className="w-5 h-5" aria-hidden="true" /> Got it <kbd aria-hidden="true" className="border-white/40 text-inherit">Y</kbd>
      </button>
    </div>
  );
}

function AskBreak({ onBreak, onKeepGoing }: { onBreak: () => void; onKeepGoing: () => void }) {
  return (
    <section className="panel-raised mx-auto max-w-md p-10 text-center space-y-6 fade-up" aria-labelledby="ask-break">
      <div className="icon-tile mx-auto">
        <Coffee className="w-5 h-5" aria-hidden="true" />
      </div>
      <h3 id="ask-break" className="font-editorial text-3xl font-semibold">
        Take a short break?
      </h3>
      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" onClick={onKeepGoing} className="btn-secondary min-h-[52px] px-6">
          Keep going
        </button>
        <button type="button" onClick={onBreak} className="btn-primary min-h-[52px] px-6">
          Break
        </button>
      </div>
    </section>
  );
}

/** A two-minute calm screen. */
function BreakScreen({ onDone }: { onDone: () => void }) {
  const [left, setLeft] = useState(BREAK_LENGTH_S);
  useEffect(() => {
    const id = setInterval(() => setLeft((l) => Math.max(0, l - 1)), 1000);
    return () => clearInterval(id);
  }, []);
  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, "0");
  return (
    <section className="mx-auto max-w-md p-10 text-center space-y-6 fade-up" aria-labelledby="break-title">
      <div className="mx-auto h-28 w-28 rounded-full bg-[var(--accent-soft)] breathe" aria-hidden="true" />
      <h3 id="break-title" className="font-editorial text-3xl font-semibold">
        {left > 0 ? "Breathe slowly" : "Welcome back"}
      </h3>
      <p className="text-2xl tabular-nums" aria-live="off">
        {mm}:{ss}
      </p>
      <button type="button" onClick={onDone} className="btn-primary min-h-[52px] px-6">
        Back to cards
      </button>
    </section>
  );
}

/** End of a session. */
function SessionSummary({ answers, dueLeft, onContinue }: { answers: Answered[]; dueLeft: number; onContinue: () => void }) {
  const sum = summarise(answers);
  const stats = [
    { label: "Cards reviewed", value: String(sum.reviewed) },
    { label: "Got it", value: `${sum.got} of ${sum.reviewed}` },
    { label: "Next review", value: sum.nextDue ? relativeDay(sum.nextDue) : "—" },
  ];
  return (
    <section className="panel-raised mx-auto max-w-2xl p-8 space-y-6 fade-up" aria-labelledby="summary-title">
      <h3 id="summary-title" className="text-center font-editorial text-3xl font-semibold">
        Session done
      </h3>
      <dl className="grid grid-cols-3 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl bg-[var(--bg-subtle)] p-4 text-center">
            <dt className="text-sm muted">{s.label}</dt>
            <dd className="font-editorial text-2xl font-semibold mt-1">{s.value}</dd>
          </div>
        ))}
      </dl>
      {sum.weak.length > 0 && (
        <div className="space-y-2 text-center">
          <h4 className="font-bold">Ideas that need work</h4>
          <ul className="flex flex-wrap justify-center gap-2">
            {sum.weak.map((name) => (
              <li key={name} className="chip text-sm">
                <span className="h-2 w-2 rounded-full bg-[var(--mastery-low)]" aria-hidden="true" /> {name}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="flex flex-wrap justify-center gap-3">
        {dueLeft > 0 && (
          <button type="button" onClick={onContinue} className="btn-primary">
            Keep going
          </button>
        )}
        <Link to="/library" className={dueLeft > 0 ? "btn-secondary" : "btn-primary"}>
          Back to library
        </Link>
      </div>
    </section>
  );
}

function CaughtUp({ lecture }: { lecture: LectureDetail }) {
  const next = lecture.cards.map((c) => c.dueAt).sort()[0];
  return (
    <section className="panel mx-auto max-w-xl p-10 text-center space-y-3 fade-up">
      <h3 className="font-editorial text-2xl font-semibold">All caught up</h3>
      {next && <p className="muted">Next review {relativeDay(next)}.</p>}
    </section>
  );
}
