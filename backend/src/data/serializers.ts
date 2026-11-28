import type { Card, Concept, Lecture, User } from "@prisma/client";
import type { CardView, ConceptView, LectureStage, LectureStatus, LectureSummary, SupportPref, UserProfile } from "../schemas.js";

/**
 * Database rows → API shapes. Internal fields (password hash, token hashes, SM-2 internals,
 * file hash) never leave the server.
 */
export function toProfile(user: User): UserProfile {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    isGuest: user.isGuest,
    supportPrefs: user.supportPrefs as SupportPref[],
    onboarded: user.onboarded,
  };
}

export function toSummary(l: Lecture, counts: { cards: number; concepts: number; due: number }): LectureSummary {
  return {
    id: l.id,
    createdAt: l.createdAt.toISOString(),
    filename: l.filename,
    title: l.title,
    status: l.status as LectureStatus,
    stage: l.stage as LectureStage,
    error: l.error,
    isDemo: l.isDemo,
    cardCount: counts.cards,
    conceptCount: counts.concepts,
    dueCount: counts.due,
  };
}

export function toCardView(c: Card): CardView {
  return {
    id: c.id,
    conceptId: c.conceptId,
    heading: c.heading,
    bullets: c.bullets as string[],
    question: c.question,
    answer: c.answer,
    sourceIdx: c.sourceIdx,
    phrase: c.phrase,
    reviewFirst: c.reviewFirst,
    dueAt: c.dueAt.toISOString(),
  };
}

export function toConceptView(c: Concept, mastery: Map<string, number>): ConceptView {
  const { id, name, definition, sourceIdx, phrase, importance, order, layer } = c;
  return { id, name, definition, sourceIdx, phrase, importance, order, layer, mastery: mastery.get(c.id) ?? null };
}
