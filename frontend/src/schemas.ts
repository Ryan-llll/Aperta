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
  keyTakeaways: z.array(z.string().min(1)).min(1).max(6),
  terms: z.array(TermSchema),
  concepts: z.array(ConceptDraftSchema),
  links: z.array(LinkDraftSchema).default([]),
  cards: z.array(CardDraftSchema),
});
export type Digest = z.infer<typeof DigestSchema>;

export const UpdateProfileBodySchema = z.object({ supportPrefs: z.array(SupportPrefSchema).optional(), onboarded: z.boolean().optional() });

export const RegisterBodySchema = z.object({ email: z.string().email(), password: z.string().min(8).max(128) });
export const LoginBodySchema = z.object({ email: z.string().email(), password: z.string().min(1).max(128) });

export const ReviewSubmitBodySchema = z.object({
  cardId: z.string().min(1),
  rating: ReviewRatingSchema,
  armKey: ArmKeySchema,
  ms: z.number().int().nonnegative().max(600_000),
});

export interface UserProfile {
  id: string;
  email: string | null;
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

export interface Progress {
  dueToday: number;
  mastered: number;
  weak: Array<{ conceptId: string; name: string; lectureId: string; lectureTitle: string }>;
  upNext: { lectureId: string; title: string; concept: string | null } | null;
}

export interface Learned {
  supportPrefs: SupportPref[];
  bestFormat: ArmKey | null;
}
