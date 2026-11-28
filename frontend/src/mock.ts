// Demo mode: the same functions as the real API, answered from memory.
import { BKT, MASTERED, pickRootCause, updateMastery, WEAK } from "../../backend/src/learning/mastery";
import { scheduleCard } from "../../backend/src/learning/sm2";
import type { Api, NextCard } from "./api";
import { cardStates, demoSets } from "./mockData";
import type { CardReason, CardView, LectureDetail, UserProfile } from "./schemas";

let user: UserProfile | null = null;
const sets: LectureDetail[] = demoSets;

// Makes a demo user. Guests have no email.
function makeUser(email: string | null): UserProfile {
  return { id: "demo-user", email, isGuest: !email, supportPrefs: ["language", "reading"], onboarded: Boolean(email) };
}

// Finds a demo set by id, or fails like the real API would.
function findSet(id: string): LectureDetail {
  const set = sets.find((s) => s.id === id);
  if (!set) throw new Error("Study set not found.");
  return set;
}

// Cards waiting for review: due now, or marked "review first".
function dueCards(set: LectureDetail): CardView[] {
  // Teaching order of the card's concept, so basics come first.
  const order = (c: CardView) => set.concepts.find((x) => x.id === c.conceptId)?.order ?? 0;
  return set.cards
    .filter((c) => c.reviewFirst || new Date(c.dueAt) <= new Date())
    .sort((a, b) => Number(Boolean(b.reviewFirst)) - Number(Boolean(a.reviewFirst)) || a.dueAt.localeCompare(b.dueAt) || order(a) - order(b));
}

// Same reasons as the backend's whyThisCard.
function reasonFor(set: LectureDetail, card: CardView): CardReason {
  const state = cardStates.get(card.id)!;
  const concept = set.concepts.find((c) => c.id === card.conceptId)?.name ?? card.heading;
  if (card.reviewFirst) return { kind: "root", missed: card.reviewFirst, concept };
  if (state.reps === 0 && state.lapses === 0) return { kind: "new" };
  return { kind: state.lapses > 0 ? "hard" : "due" };
}

// After "Again": mark a card of the weakest prerequisite as "review first".
function queueRootCause(set: LectureDetail, conceptId: string, missed: string) {
  const prereqs = set.links.filter((l) => l.from === conceptId).map((l) => l.to);
  const mastery = new Map(set.concepts.map((c) => [c.id, c.mastery ?? BKT.init]));
  const rootId = pickRootCause(prereqs, mastery);
  const card = set.cards.find((c) => c.conceptId === rootId);
  if (!rootId || !card) return null;
  card.reviewFirst = missed;
  return { conceptId: rootId, name: set.concepts.find((c) => c.id === rootId)!.name };
}

// Simulates the build stages for an upload, then fails honestly: demo mode cannot read files.
function fakeUpload(file: File): { id: string } {
  const id = `upload-${Date.now()}`;
  const set: LectureDetail = { ...sets[0], id, filename: file.name, title: null, isDemo: false, status: "PROCESSING", stage: "READING" };
  sets.unshift(set);
  setTimeout(() => (set.stage = "UNDERSTANDING"), 1200);
  setTimeout(() => Object.assign(set, { status: "FAILED", error: "Demo mode cannot read files. Start the backend to build real study sets." }), 2600);
  return { id };
}

export const mockApi: Api = {
  // The demo user, or null before logging in.
  me: async () => user,
  // Starts a guest in demo mode.
  guest: async () => (user = makeUser(null)),
  // Registers (or upgrades) in demo mode.
  register: async (email) => (user = { ...makeUser(email), onboarded: user?.onboarded ?? false }),
  // Logs in in demo mode.
  login: async (email) => (user = makeUser(email)),
  // Logs out in demo mode.
  logout: async () => void (user = null),
  // Saves the onboarding answer in memory.
  updateProfile: async (body) => (user = { ...user!, ...body }),
  // The demo has already learned that questions-first cards work best.
  learned: async () => ({ supportPrefs: user?.supportPrefs ?? [], bestFormat: "recall_first" }),
  // Downloads the demo data.
  exportData: async () => new Blob([JSON.stringify({ profile: user, lectures: sets }, null, 2)]),
  // Forgets the demo user.
  deleteAccount: async () => void (user = null),
  // All demo sets, without their contents.
  lectures: async () => sets.map(({ digest, chunks, cards, concepts, links, ...summary }) => summary),
  // A copy of one demo set, so React sees a new object after each change.
  lecture: async (id) => structuredClone(findSet(id)),
  // Pretends to build, then explains that demo mode cannot read files.
  upload: async (file) => fakeUpload(file),
  // Removes a demo set from memory.
  deleteLecture: async (id) => void sets.splice(sets.indexOf(findSet(id)), 1),
  // The next due card, with the same reasons as the real backend.
  nextCard: async (lectureId): Promise<NextCard> => {
    const set = findSet(lectureId);
    const card = dueCards(set)[0];
    return card ? { card, armKey: "recall_first", reason: reasonFor(set, card) } : { card: null };
  },
  // Updates schedule and mastery, and queues a root-cause review after "Again".
  review: async (cardId, rating) => {
    const set = sets.find((s) => s.cards.some((c) => c.id === cardId))!;
    const card = set.cards.find((c) => c.id === cardId)!;
    const state = scheduleCard(cardStates.get(cardId)!, rating);
    Object.assign(card, { dueAt: state.dueAt.toISOString(), reviewFirst: null });
    cardStates.set(cardId, state);
    const concept = set.concepts.find((c) => c.id === card.conceptId);
    if (!concept) return { rootCause: null };
    concept.mastery = updateMastery(concept.mastery ?? BKT.init, rating >= 3);
    return { rootCause: rating === 1 ? queueRootCause(set, concept.id, concept.name) : null };
  },
  // Progress across all demo sets.
  progress: async () => {
    const concepts = sets.filter((s) => s.status === "READY").flatMap((s) => s.concepts.map((c) => ({ ...c, set: s })));
    const next = sets.find((s) => s.status === "READY" && dueCards(s).length > 0);
    const nextCard = next && dueCards(next)[0];
    return {
      dueToday: sets.filter((s) => s.status === "READY").reduce((n, s) => n + dueCards(s).length, 0),
      mastered: concepts.filter((c) => (c.mastery ?? 0) >= MASTERED).length,
      weak: concepts
        .filter((c) => c.mastery !== null && c.mastery < WEAK)
        .sort((a, b) => a.mastery! - b.mastery!)
        .slice(0, 5)
        .map((c) => ({ conceptId: c.id, name: c.name, lectureId: c.set.id, lectureTitle: c.set.title ?? c.set.filename })),
      upNext: next && nextCard ? { lectureId: next.id, title: next.title ?? "", concept: next.concepts.find((c) => c.id === nextCard.conceptId)?.name ?? null } : null,
    };
  },
};
