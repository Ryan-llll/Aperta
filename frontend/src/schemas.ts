// GENERATED FROM backend/src/schemas.ts — DO NOT EDIT DIRECTLY.
// Run `node scripts/sync-schemas.mjs` to update.

import { z } from "zod";

export const SupportPrefSchema = z.enum([
  "language",
  "focus",
  "reading",
  "vision",
]);
export type SupportPref = z.infer<typeof SupportPrefSchema>;

export const BridgeLangCodeSchema = z.enum([
  "en",
  "fr",
  "ary", // Moroccan Darija (Latin-script Arabizi)
  "es",
  "ar",
  "de",
  "pt",
]);
export type BridgeLangCode = z.infer<typeof BridgeLangCodeSchema>;

export const VERIFIED_BRIDGE_LANGS: ReadonlySet<string> = new Set([
  "en",
  "fr",
  "ary",
]);

export const BRIDGE_LANG_LABELS: Record<BridgeLangCode, string> = {
  en: "English",
  fr: "Français",
  ary: "Darija (Arabizi)",
  es: "Español",
  ar: "العربية (Arabic)",
  de: "Deutsch",
  pt: "Português",
};

export const LectureStatusSchema = z.enum([
  "QUEUED",
  "PARSING",
  "GENERATING",
  "VALIDATING",
  "DONE",
  "FAILED",
]);
export type LectureStatus = z.infer<typeof LectureStatusSchema>;

export const ArmKeySchema = z.enum(["full", "recall_first", "minimal"]);
export type ArmKey = z.infer<typeof ArmKeySchema>;

export const ReviewRatingSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
]);
export type ReviewRating = z.infer<typeof ReviewRatingSchema>;

export const ChunkSchema = z.object({
  idx: z.number().int().nonnegative(),
  label: z.string().min(1),
  text: z.string(),
});
export type Chunk = z.infer<typeof ChunkSchema>;

export const TermTranslationSchema = z.object({
  lang: BridgeLangCodeSchema,
  term: z.string().min(1),
  explanation: z.string().min(1),
  verified: z.boolean().optional(),
});
export type TermTranslation = z.infer<typeof TermTranslationSchema>;

export const GlossaryTermSchema = z.object({
  term: z.string().min(1),
  simpleExplanation: z.string().min(1),
  example: z.string().optional(),
  translations: z.array(TermTranslationSchema),
  sourceIdx: z.array(z.number().int().nonnegative()).min(1),
});
export type GlossaryTerm = z.infer<typeof GlossaryTermSchema>;

export const FlashcardDraftSchema = z.object({
  heading: z.string().min(1),
  bullets: z.array(z.string().min(1)).min(1).max(3),
  question: z.string().min(1),
  answer: z.string().min(1),
  sourceIdx: z.array(z.number().int().nonnegative()).min(1),
});
export type FlashcardDraft = z.infer<typeof FlashcardDraftSchema>;

export const DigestSchema = z.object({
  title: z.string().min(1),
  docLanguage: z.string().min(2).default("en"),
  overview: z.string().min(1),
  keyTakeaways: z.array(z.string().min(1)).min(1).max(6),
  glossary: z.array(GlossaryTermSchema),
  cards: z.array(FlashcardDraftSchema),
});
export type Digest = z.infer<typeof DigestSchema>;

export const UserProfileSchema = z.object({
  id: z.string(),
  email: z.string().email().nullable(),
  isGuest: z.boolean(),
  supportPrefs: z.array(SupportPrefSchema),
  bridgeLangs: z.array(BridgeLangCodeSchema).max(2),
  consentAt: z.string().nullable(),
  createdAt: z.string(),
});
export type UserProfile = z.infer<typeof UserProfileSchema>;

export const UpdateProfileBodySchema = z.object({
  supportPrefs: z.array(SupportPrefSchema).optional(),
  bridgeLangs: z.array(BridgeLangCodeSchema).max(2).optional(),
  consent: z.boolean().optional(),
});

export const RegisterBodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
});

export const LoginBodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(128),
});

export const ReviewSubmitBodySchema = z.object({
  cardId: z.string().min(1),
  rating: ReviewRatingSchema,
  armKey: ArmKeySchema,
  ms: z.number().int().nonnegative().max(600_000),
});

export const CardViewSchema = z.object({
  id: z.string(),
  lectureId: z.string(),
  heading: z.string(),
  bullets: z.array(z.string()),
  question: z.string(),
  answer: z.string(),
  sourceIdx: z.array(z.number().int()),
  dueAt: z.string(),
  intervalDays: z.number(),
  ease: z.number(),
  reps: z.number().int(),
  lapses: z.number().int(),
});
export type CardView = z.infer<typeof CardViewSchema>;

export const LectureSummarySchema = z.object({
  id: z.string(),
  filename: z.string(),
  title: z.string().nullable(),
  status: LectureStatusSchema,
  error: z.string().nullable(),
  groundingPct: z.number().nullable(),
  tokensIn: z.number().int().nullable(),
  tokensOut: z.number().int().nullable(),
  ms: z.number().int().nullable(),
  createdAt: z.string(),
});
export type LectureSummary = z.infer<typeof LectureSummarySchema>;

export const LectureDetailSchema = LectureSummarySchema.extend({
  langKey: z.string(),
  digest: DigestSchema.nullable(),
  chunks: z.array(ChunkSchema),
  cards: z.array(CardViewSchema),
});
export type LectureDetail = z.infer<typeof LectureDetailSchema>;

export const MetricsResponseSchema = z.object({
  totalRequests: z.number().int(),
  p50Ms: z.number(),
  p95Ms: z.number(),
  totalLectures: z.number().int(),
  doneLectures: z.number().int(),
  cacheHitRate: z.number(),
  avgGroundingPct: z.number().nullable(),
  avgLectureMs: z.number().nullable(),
  estimatedCostPerLectureUsd: z.number().nullable(),
});
export type MetricsResponse = z.infer<typeof MetricsResponseSchema>;
