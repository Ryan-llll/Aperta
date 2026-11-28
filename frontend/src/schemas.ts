// GENERATED FROM backend/src/schemas.ts — DO NOT EDIT DIRECTLY.
// Run `node scripts/sync-schemas.mjs` to update.

import { z } from "zod";

// What the student told us helps them. Never a diagnosis.
export const SupportPrefSchema = z.enum(["language", "focus", "reading", "vision"]);
export type SupportPref = z.infer<typeof SupportPrefSchema>;

// The three card layouts the bandit chooses between.
export const ArmKeySchema = z.enum(["full", "recall_first", "minimal"]);
export type ArmKey = z.infer<typeof ArmKeySchema>;

// 1 = Again, 2 = Hard, 3 = Good, 4 = Easy.
export const ReviewRatingSchema = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]);
export type ReviewRating = z.infer<typeof ReviewRatingSchema>;

export type LectureStatus = "PROCESSING" | "READY" | "FAILED";
export type LectureStage = "READING" | "UNDERSTANDING" | "CHECKING" | "READY";

export const ChunkSchema = z.object({ idx: z.number().int().nonnegative(), label: z.string().min(1), text: z.string() });
export type Chunk = z.infer<typeof ChunkSchema>;

// Every generated item points to one slide (sourceIdx) and the exact phrase found there.
const source = { sourceIdx: z.number().int().nonnegative(), phrase: z.string().optional() };

const TranslationSchema = z.object({ term: z.string().min(1), text: z.string().min(1) });

export const TermSchema = z.object({
  term: z.string().min(1),
  simple: z.string().min(1),
  example: z.string().optional(),
  fr: TranslationSchema,
  ary: TranslationSchema,
  ...source,
});
export type Term = z.infer<typeof TermSchema>;

export const ConceptDraftSchema = z.object({ name: z.string().min(1), definition: z.string().min(1), ...source });
export type ConceptDraft = z.infer<typeof ConceptDraftSchema>;

// "from" needs "to".
export const LinkDraftSchema = z.object({ from: z.string().min(1), to: z.string().min(1) });
export type LinkDraft = z.infer<typeof LinkDraftSchema>;

export const CardDraftSchema = z.object({
  concept: z.string().optional(),
  heading: z.string().min(1),
  bullets: z.array(z.string().min(1)).min(1).max(3),
  question: z.string().min(1),
  answer: z.string().min(1),
  ...source,
});
export type CardDraft = z.infer<typeof CardDraftSchema>;

export const DigestSchema = z.object({
  title: z.string().min(1),
  docLanguage: z.string().min(2).default("en"),
  overview: z.string().min(1),
  // The same overview in French and in Moroccan Darija (Latin letters). Optional for older sets.
  overviewFr: z.string().min(1).optional(),
  overviewAry: z.string().min(1).optional(),
  keyTakeaways: z.array(z.string().min(1)).min(1).max(6),
  terms: z.array(TermSchema),
  concepts: z.array(ConceptDraftSchema),
  links: z.array(LinkDraftSchema).default([]),
  cards: z.array(CardDraftSchema),
});
export type Digest = z.infer<typeof DigestSchema>;

export const UpdateProfileBodySchema = z.object({
  supportPrefs: z.array(SupportPrefSchema).max(4).optional(),
  onboarded: z.boolean().optional(),
  name: z.string().trim().max(40).nullable().optional(),
});

export const RegisterBodySchema = z.object({ email: z.string().email(), password: z.string().min(8).max(128) });
export const LoginBodySchema = z.object({ email: z.string().email(), password: z.string().min(1).max(128) });

// The student answers "Got it" or "Not yet"; the server turns that and the answer time into a grade.
export const OutcomeSchema = z.enum(["got", "notyet"]);
export type Outcome = z.infer<typeof OutcomeSchema>;

export const ReviewSubmitBodySchema = z.object({
  cardId: z.string().min(1),
  outcome: OutcomeSchema,
  armKey: ArmKeySchema,
  ms: z.number().int().nonnegative().max(600_000),
});

export interface UserProfile {
  id: string;
  email: string | null;
  name: string | null;
  isGuest: boolean;
  supportPrefs: SupportPref[];
  onboarded: boolean;
}

export interface CardView {
  id: string;
  conceptId: string | null;
  heading: string;
  bullets: string[];
  question: string;
  answer: string;
  sourceIdx: number;
  phrase: string;
  reviewFirst: string | null;
  dueAt: string;
}

export interface ConceptView {
  id: string;
  name: string;
  definition: string;
  sourceIdx: number;
  phrase: string;
  importance: number;
  order: number;
  layer: number;
  mastery: number | null;
}

export interface LectureSummary {
  id: string;
  createdAt: string;
  dueCount: number;
  filename: string;
  title: string | null;
  status: LectureStatus;
  stage: LectureStage;
  error: string | null;
  isDemo: boolean;
  cardCount: number;
  conceptCount: number;
}

export interface LectureDetail extends LectureSummary {
  digest: Digest | null;
  chunks: Chunk[];
  cards: CardView[];
  concepts: ConceptView[];
  links: Array<{ from: string; to: string }>;
}

// Why the scheduler picked this card, turned into one sentence by the frontend.
export type CardReason =
  | { kind: "root"; missed: string; concept: string }
  | { kind: "new" | "hard" | "due" };

export type NextCard = { card: CardView; armKey: ArmKey; reason: CardReason; dueLeft: number } | { card: null; dueLeft: 0 };

export type Speed = "fast" | "normal" | "slow";

export interface ReviewResult {
  rating: ReviewRating;
  rootCause: { conceptId: string; name: string } | null;
  nextDueAt: string;
  intervalDays: number;
  speed: Speed;
  ms: number;
  // Mastery of the card's concept before and after this answer.
  mastery: { conceptId: string; name: string; from: number; p: number } | null;
}

export interface Progress {
  dueToday: number;
  mastered: number;
  weak: Array<{ conceptId: string; name: string; lectureId: string; lectureTitle: string; mastery: number }>;
  upNext: { lectureId: string; title: string; concept: string | null } | null;
  sets: Array<{ lectureId: string; title: string; concepts: number; practiced: number; mastered: number; average: number; due: number; topWeak: string | null }>;
  // The last 7 days of studying (no streaks: missing a day costs nothing). `mastered`: ideas newly learned.
  week: { reviewed: number; correct: number; avgMs: number; activeDays: number; mastered: number; days: Array<{ date: string; reviewed: number }> };
}

export type TimeSlot = "morning" | "afternoon" | "evening" | "night";

/** Numbers about how one student learns, all computed from their own answers (never by the AI). */
export interface ProfileStats {
  answers: number;
  formats: Array<{ armKey: ArmKey; answers: number; correct: number; avgMs: number }>;
  bestFormat: { armKey: ArmKey; answers: number; correct: number } | null;
  bestTime: { slot: TimeSlot; answers: number; correct: number } | null;
  session: { minutes: number; cards: number; sessions: number; answers: number } | null;
  usage: { read: number; listen: number };
  weakest: string[];
  // What Aperta changed because of these answers, newest first.
  changes: Array<{ at: string; text: string }>;
}

export interface LearningInsights {
  // True when the student has too few answers: `stats` is then a believable sample, shown as "demo".
  sample: boolean;
  answersNeeded: number;
  stats: ProfileStats;
  concepts: Array<{ lectureId: string; lectureTitle: string; items: Array<{ id: string; name: string; mastery: number | null }> }>;
}

/** Three sentences about the student. The AI only writes the wording; every number comes from ProfileStats. */
export interface Portrait {
  sample: boolean;
  answers: number;
  sentences: string[];
}

export const UsageBodySchema = z.object({ kind: z.enum(["read", "listen"]) });
export const TzQuerySchema = z.object({ tz: z.coerce.number().int().min(-840).max(840).default(0) });

