// Demo mode: the same functions as the real API, answered from memory with the real algorithms.
import { computeProfile, PROFILE_MIN_ANSWERS, portraitTemplate, sampleLogs } from "../../backend/src/learning/profile";
import { masterySummary, weekSummary } from "../../backend/src/learning/summary";
import { BKT, MASTERED, pickRootCause, updateMastery, WEAK } from "../../backend/src/learning/mastery";
import { queueOrder, whyThisCard } from "../../backend/src/learning/scheduler";
import { scheduleCard } from "../../backend/src/learning/sm2";
import { classifySpeed, gradeFromOutcome, typicalMs } from "../../backend/src/learning/timing";
import type { Api } from "./api";
import { cardStates, demoSets, mockLogs } from "./mockData";
import type { ArmKey, LearningInsights, LectureDetail, NextCard, Outcome, Portrait, Progress, ReviewResult, UserProfile } from "./schemas";

let user: UserProfile | null = null;
const sets: LectureDetail[] = demoSets;
const arms: Array<{ armKey: ArmKey; alpha: number; beta: number }> = [
  { armKey: "full", alpha: 5, beta: 5 },
  { armKey: "recall_first", alpha: 14, beta: 4 },
  { armKey: "minimal", alpha: 3, beta: 5 },
];
const wait = (ms = 120) => new Promise((r) => setTimeout(r, ms)); // feels like a real network
const DAY_MS = 86_400_000;

function makeUser(email: string | null): UserProfile {
  return {
    id: "demo-user",
    email,
    name: email ? (user?.name ?? "Demo student") : null,
    isGuest: !email,
    supportPrefs: user?.supportPrefs ?? ["language"],
    onboarded: Boolean(email) || Boolean(user?.onboarded),
  };
}

function findSet(id: string): LectureDetail {
  const set = sets.find((s) => s.id === id);
  if (!set) throw new Error("Study set not found.");
  return set;
}

/** The set's due cards in scheduler order. */
function queue(set: LectureDetail) {
  const order = (conceptId: string | null) => set.concepts.find((c) => c.id === conceptId)?.order ?? null;
  const cards = set.cards.map((c) => ({ ...c, ...cardStates.get(c.id)!, dueAt: new Date(c.dueAt), conceptOrder: order(c.conceptId), view: c }));
  return queueOrder(cards, new Date());
}

const withDue = (set: LectureDetail): LectureDetail => ({ ...set, dueCount: set.status === "READY" ? queue(set).length : 0 });

function queueRootCause(set: LectureDetail, conceptId: string, missed: string) {
  const prereqs = set.links.filter((l) => l.from === conceptId).map((l) => l.to);
  const rootId = pickRootCause(prereqs, new Map(set.concepts.map((c) => [c.id, c.mastery ?? BKT.init])));
  const card = set.cards.find((c) => c.conceptId === rootId);
  if (!rootId || !card) return null;
  card.reviewFirst = missed;
  return { conceptId: rootId, name: set.concepts.find((c) => c.id === rootId)!.name };
}

function fakeUpload(file: File): { id: string } {
  const id = `upload-${Date.now()}`;
  const set: LectureDetail = { ...sets[0], id, filename: file.name, title: null, isDemo: false, status: "PROCESSING", stage: "READING", createdAt: new Date().toISOString() };
  sets.unshift(set);
  setTimeout(() => (set.stage = "UNDERSTANDING"), 1200);
  setTimeout(() => (set.stage = "CHECKING"), 2400);
  setTimeout(() => Object.assign(set, { status: "FAILED", error: "Demo mode cannot read files. Start the backend to build real study sets." }), 3400);
  return { id };
}

function week(now: Date): Progress["week"] {
  const recent = mockLogs.filter((l) => l.at.getTime() >= now.getTime() - 7 * DAY_MS);
  const conceptOf = (cardId: string) => sets.flatMap((st) => st.cards).find((c) => c.id === cardId)?.conceptId ?? null;
  return weekSummary(recent.map((l) => ({ ...l, card: { conceptId: conceptOf(l.cardId) } })), now);
}

function progress(): Progress {
  const now = new Date();
  const ready = sets.filter((s) => s.status === "READY");
  const concepts = ready.flatMap((s) => s.concepts.map((c) => ({ ...c, set: s })));
  const weak = concepts.filter((c) => c.mastery !== null && c.mastery < WEAK).sort((a, b) => a.mastery! - b.mastery!);
  const next = ready.map((s) => ({ s, q: queue(s) })).find((x) => x.q.length > 0);
  return {
    dueToday: ready.reduce((n, s) => n + queue(s).length, 0),
    mastered: concepts.filter((c) => (c.mastery ?? 0) >= MASTERED).length,
    weak: weak.slice(0, 8).map((c) => ({ conceptId: c.id, name: c.name, lectureId: c.set.id, lectureTitle: c.set.title ?? c.set.filename, mastery: c.mastery! })),
    upNext: next ? { lectureId: next.s.id, title: next.s.title ?? "", concept: next.s.concepts.find((c) => c.id === next.q[0].conceptId)?.name ?? null } : null,
    sets: ready.map((s) => ({
      lectureId: s.id,
      title: s.title ?? s.filename,
      ...masterySummary(s.concepts.map((c) => c.mastery), MASTERED),
      due: queue(s).length,
      topWeak: weak.find((c) => c.set.id === s.id)?.name ?? null,
    })),
    week: week(now),
  };
}

const usage = { read: 0, listen: 0 };

/** The same learning profile as the server, from the demo answers (a sample below 30 answers). */
function profile(tz: number) {
  const ready = sets.filter((st) => st.status === "READY");
  const concepts = ready.map((st) => ({ lectureId: st.id, lectureTitle: st.title ?? st.filename, items: st.concepts.map((c) => ({ id: c.id, name: c.name, mastery: c.mastery })) }));
  const weakest = concepts.flatMap((l) => l.items).filter((c) => c.mastery !== null && c.mastery < MASTERED).sort((a, b) => a.mastery! - b.mastery!).map((c) => c.name);
  const sample = mockLogs.length < PROFILE_MIN_ANSWERS;
  const heading = (cardId: string) => sets.flatMap((st) => st.cards).find((c) => c.id === cardId)?.heading;
  const stats = sample
    ? computeProfile(sampleLogs(new Date(), tz), { tzOffsetMin: tz, usage: { read: 4, listen: 9 }, weakest })
    : computeProfile(mockLogs.map((l) => ({ ...l, heading: heading(l.cardId) })), { tzOffsetMin: tz, usage, weakest });
  return { sample, stats, concepts };
}

function insights(tz: number): LearningInsights {
  const { sample, stats, concepts } = profile(tz);
  return { sample, answersNeeded: Math.max(0, PROFILE_MIN_ANSWERS - mockLogs.length), stats, concepts };
}

function review(cardId: string, outcome: Outcome, armKey: ArmKey, ms: number): ReviewResult {
  const set = sets.find((s) => s.cards.some((c) => c.id === cardId))!;
  const card = set.cards.find((c) => c.id === cardId)!;
  const state = cardStates.get(cardId)!;
  const concept = set.concepts.find((c) => c.id === card.conceptId);
  const reason = whyThisCard({ ...state, id: cardId, dueAt: new Date(card.dueAt), reviewFirst: card.reviewFirst, conceptOrder: null }, concept?.name ?? null, card.heading);
  const speed = classifySpeed(ms, typicalMs(mockLogs.filter((l) => l.rating >= 3).map((l) => l.ms)));
  const rating = gradeFromOutcome(outcome, speed);
  const sm2 = scheduleCard(state, rating);
  const intervalDays = sm2.intervalDays;
  const dueAt = new Date(Date.now() + intervalDays * DAY_MS).toISOString();
  cardStates.set(cardId, { ...sm2, intervalDays });
  Object.assign(card, { dueAt, reviewFirst: null });
  const arm = arms.find((a) => a.armKey === armKey)!;
  if (rating >= 3) arm.alpha++;
  else arm.beta++;
  const log = { at: new Date(), cardId, lectureId: set.id, rating, armKey, ms, speed, reasonKind: reason.kind, reasonDetail: reason.kind === "root" ? reason.missed : null, intervalDays, masteryFrom: null as number | null, masteryTo: null as number | null };
  mockLogs.push(log);
  if (!concept) return { rating, rootCause: null, nextDueAt: dueAt, intervalDays, speed, ms, mastery: null };
  const from = concept.mastery ?? BKT.init;
  concept.mastery = updateMastery(from, rating >= 3);
  Object.assign(log, { masteryFrom: from, masteryTo: concept.mastery });
  const rootCause = rating === 1 ? queueRootCause(set, concept.id, concept.name) : null;
  return { rating, rootCause, nextDueAt: dueAt, intervalDays, speed, ms, mastery: { conceptId: concept.id, name: concept.name, from, p: concept.mastery } };
}

export const mockApi: Api = {
  me: async () => user,
  guest: async () => (user = makeUser(null)),
  register: async (email) => (user = { ...makeUser(email), isGuest: false }),
  login: async (email) => (user = { ...makeUser(email), onboarded: true }),
  logout: async () => void (user = null),
  updateProfile: async (body) => (user = { ...user!, ...body }),
  insights: async (tz = new Date().getTimezoneOffset()) => {
    await wait();
    return insights(tz);
  },
  portrait: async (tz = new Date().getTimezoneOffset()): Promise<Portrait> => {
    await wait(400);
    const { sample, stats } = profile(tz);
    return { sample, answers: stats.answers, sentences: portraitTemplate(stats) };
  },
  usage: async (kind) => void usage[kind]++,
  exportData: async () => new Blob([JSON.stringify({ profile: user, lectures: sets, reviews: mockLogs }, null, 2)], { type: "application/json" }),
  deleteAccount: async () => void (user = null),
  lectures: async () => {
    await wait();
    return sets.map((s) => {
      const { digest: _d, chunks: _c, cards: _ca, concepts: _co, links: _l, ...summary } = withDue(s);
      return summary;
    });
  },
  lecture: async (id) => {
    await wait();
    return structuredClone(withDue(findSet(id)));
  },
  upload: async (file) => fakeUpload(file),
  deleteLecture: async (id) => void sets.splice(sets.indexOf(findSet(id)), 1),
  nextCard: async (lectureId): Promise<NextCard> => {
    const set = findSet(lectureId);
    const q = queue(set);
    const first = q[0];
    if (!first) return { card: null, dueLeft: 0 };
    const concept = set.concepts.find((c) => c.id === first.conceptId)?.name ?? null;
    const armKey: ArmKey = mockLogs.length % 7 === 6 ? "full" : "recall_first";
    return { card: first.view, armKey, reason: whyThisCard(first, concept, first.heading), dueLeft: q.length };
  },
  review: async (cardId, outcome, armKey, ms) => review(cardId, outcome, armKey, ms),
  progress: async () => {
    await wait();
    return progress();
  },
};
