// The learning profile: best card format, best time of day, ideal session length and what Aperta
// changed, all computed from the student's own answers. Only type imports, so the frontend demo
// mode runs exactly the same code.
import type { ArmKey, ProfileStats, TimeSlot } from "../schemas.js";

export interface ProfileLog {
  at: Date;
  armKey: string;
  rating: number;
  ms: number;
  speed: string | null;
  reasonKind: string | null;
  reasonDetail: string | null;
  heading?: string;
}

/** Below this many answers the page shows a sample profile, labelled "demo". */
export const PROFILE_MIN_ANSWERS = 30;
const SESSION_GAP_MS = 30 * 60_000;
const BUCKET_MIN = 4;
const MIN_PER_FORMAT = 5;
const MIN_PER_SLOT = 6;

export const FORMAT_NAME: Record<ArmKey, string> = { recall_first: "question-first", full: "full-explanation", minimal: "one-point" };
export const SLOT_NAME: Record<TimeSlot, string> = { morning: "in the morning", afternoon: "in the afternoon", evening: "in the evening", night: "at night" };

/** The part of the day for a time, in the student's own time zone (offset as from Date.getTimezoneOffset). */
export function timeSlot(at: Date, tzOffsetMin: number): TimeSlot {
  const hour = new Date(at.getTime() - tzOffsetMin * 60_000).getUTCHours();
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 22) return "evening";
  return "night";
}

/** Splits answers (oldest first) into study sessions: a pause of 30 minutes starts a new one. */
export function sessionsOf(logs: ProfileLog[]): ProfileLog[][] {
  const out: ProfileLog[][] = [];
  for (const log of logs) {
    const last = out.at(-1);
    if (last && log.at.getTime() - last.at(-1)!.at.getTime() < SESSION_GAP_MS) last.push(log);
    else out.push([log]);
  }
  return out;
}

const right = (l: ProfileLog) => l.rating >= 3;
const rate = (logs: ProfileLog[]) => logs.filter(right).length / logs.length;

/** Per format: answers, answers right and average time. The best one needs enough answers on at least two. */
function formats(logs: ProfileLog[]) {
  const keys: ArmKey[] = ["recall_first", "full", "minimal"];
  const rows = keys.map((armKey) => {
    const mine = logs.filter((l) => l.armKey === armKey);
    return { armKey, answers: mine.length, correct: mine.filter(right).length, avgMs: mine.length ? Math.round(mine.reduce((s, l) => s + l.ms, 0) / mine.length) : 0 };
  });
  const tried = rows.filter((r) => r.answers >= MIN_PER_FORMAT);
  const best = tried.length >= 2 ? tried.sort((a, b) => b.correct / b.answers - a.correct / a.answers)[0] : null;
  return { rows, best: best ? { armKey: best.armKey, answers: best.answers, correct: best.correct } : null };
}

/** The part of the day with the highest share of right answers, if at least two parts have enough answers. */
function bestTime(logs: ProfileLog[], tz: number): ProfileStats["bestTime"] {
  const slots = new Map<TimeSlot, ProfileLog[]>();
  for (const l of logs) slots.set(timeSlot(l.at, tz), [...(slots.get(timeSlot(l.at, tz)) ?? []), l]);
  const enough = [...slots].filter(([, ls]) => ls.length >= MIN_PER_SLOT);
  if (enough.length < 2) return null;
  const [slot, ls] = enough.sort((a, b) => rate(b[1]) - rate(a[1]))[0];
  return { slot, answers: ls.length, correct: ls.filter(right).length };
}

/**
 * Ideal session length: answers are grouped by minutes into the session (4-minute steps). The
 * session is "ideal" up to the last step that stays close to how well the student starts.
 * Cards per session follow from the student's own pace.
 */
function idealSession(sessions: ProfileLog[][]): ProfileStats["session"] {
  const used = sessions.filter((s) => s.length >= 3);
  if (used.length < 3) return null;
  const buckets: ProfileLog[][] = [];
  let minutes = 0;
  let answers = 0;
  for (const s of used) {
    const start = s[0].at.getTime();
    minutes += (s.at(-1)!.at.getTime() - start) / 60_000 + 1;
    answers += s.length;
    for (const l of s) (buckets[Math.floor((l.at.getTime() - start) / 60_000 / BUCKET_MIN)] ??= []).push(l);
  }
  const first = buckets[0] ? rate(buckets[0]) : 0;
  let end = BUCKET_MIN;
  for (let b = 1; b < buckets.length; b++) {
    if (!buckets[b] || buckets[b].length < 4 || rate(buckets[b]) < first - 0.12) break;
    end = (b + 1) * BUCKET_MIN;
  }
  const ideal = Math.min(20, Math.max(BUCKET_MIN, Math.min(end, Math.ceil(minutes / used.length) + 2)));
  const pace = answers / minutes;
  return { minutes: ideal, cards: Math.min(15, Math.max(6, Math.round(ideal * pace))), sessions: used.length, answers };
}

/** What Aperta actually changed because of these answers, newest first, at most three. */
function changes(logs: ProfileLog[], session: ProfileStats["session"]): ProfileStats["changes"] {
  const out: Array<{ at: Date; text: string; kind: number }> = [];
  // 1. Format switches: the most shown format over the last 10 answers changed.
  let dominant: string | null = null;
  for (let i = 10; i <= logs.length; i++) {
    const counts = new Map<string, number>();
    for (const l of logs.slice(i - 10, i)) counts.set(l.armKey, (counts.get(l.armKey) ?? 0) + 1);
    const top = [...counts].sort((a, b) => b[1] - a[1])[0][0];
    if (dominant && top !== dominant && top in FORMAT_NAME) out.push({ kind: 0, at: logs[i - 1].at, text: `Switched to ${FORMAT_NAME[top as ArmKey]} cards` });
    dominant = top;
  }
  // 2. Session length, set from the student's own answers.
  if (session && logs.length) out.push({ kind: 1, at: logs.at(-1)!.at, text: session.minutes < 12 ? `Shortened sessions to ${session.minutes} min` : `Set sessions to about ${session.minutes} min` });
  // 3. A missing basic brought back before the idea that was missed.
  const root = [...logs].reverse().find((l) => l.reasonKind === "root" && l.reasonDetail);
  if (root) out.push({ kind: 2, at: root.at, text: root.heading ? `Brought back ${root.heading} before ${root.reasonDetail}` : `Reviewed a basic idea before ${root.reasonDetail}` });
  // 4. Slow or missed answers come back sooner.
  const slow = logs.filter((l) => l.speed === "slow" || l.rating === 1);
  if (slow.length >= 3) out.push({ kind: 3, at: slow.at(-1)!.at, text: `Brought ${slow.length} slow or missed cards back sooner` });
  // One of each kind (the latest), so the list shows different things Aperta did.
  const picked = [0, 1, 2, 3].map((k) => out.filter((c) => c.kind === k).at(-1)).filter((c) => c !== undefined);
  return picked
    .slice(0, 3)
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .map((c) => ({ at: c.at.toISOString(), text: c.text }));
}

/** The whole profile. `logs` may come in any order. */
export function computeProfile(input: ProfileLog[], opts: { tzOffsetMin: number; usage: { read: number; listen: number }; weakest: string[] }): ProfileStats {
  const logs = [...input].sort((a, b) => a.at.getTime() - b.at.getTime());
  const f = formats(logs);
  const session = idealSession(sessionsOf(logs));
  return {
    answers: logs.length,
    formats: f.rows,
    bestFormat: f.best,
    bestTime: bestTime(logs, opts.tzOffsetMin),
    session,
    usage: opts.usage,
    weakest: opts.weakest.slice(0, 3),
    changes: changes(logs, session),
  };
}

/** A believable sample history for students with too few answers. Deterministic, so it never flickers. */
export function sampleLogs(now: Date, tzOffsetMin: number): ProfileLog[] {
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const logs: ProfileLog[] = [];
  for (let day = 20; day >= 1; day--) {
    if (day % 4 === 2) continue;
    const morning = day % 3 !== 1;
    const localMidnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - day) + tzOffsetMin * 60_000;
    let t = localMidnight + (morning ? 8.5 : 19.5) * 3_600_000;
    for (let i = 0; i < 14; i++) {
      const armKey = day > 13 ? (["full", "full", "minimal", "recall_first"] as const)[i % 4] : (["recall_first", "recall_first", "full", "recall_first", "minimal"] as const)[i % 5];
      const minutes = i * 0.85;
      const chance = (armKey === "recall_first" ? 0.92 : armKey === "full" ? 0.78 : 0.68) - (morning ? 0 : 0.2) - (minutes > 7.5 ? 0.3 : 0);
      const ok = rand() < chance;
      const ms = (armKey === "recall_first" ? 4600 : armKey === "full" ? 7200 : 5600) + Math.round(rand() * 2500) + (ok ? 0 : 3500);
      logs.push({ at: new Date(t), armKey, rating: ok ? 3 : 1, ms, speed: ms > 10_000 ? "slow" : ms < 5000 ? "fast" : "normal", reasonKind: day === 3 && i === 4 ? "root" : "due", reasonDetail: day === 3 && i === 4 ? "Eigenvalue" : null, heading: "Eigenvector" });
      t += 51_000;
    }
  }
  return logs;
}

/** The fallback portrait (and the sample one): three plain sentences built only from the numbers. */
export function portraitTemplate(s: ProfileStats): string[] {
  const out: string[] = [];
  if (s.bestFormat) out.push(`You learn best with ${FORMAT_NAME[s.bestFormat.armKey]} cards: ${s.bestFormat.correct} of ${s.bestFormat.answers} right.`);
  if (s.bestTime && s.session) out.push(`You do best ${SLOT_NAME[s.bestTime.slot]}, and your answers stay strong for about ${s.session.minutes} minutes.`);
  else if (s.bestTime) out.push(`You do best ${SLOT_NAME[s.bestTime.slot]}.`);
  else if (s.session) out.push(`Your answers stay strong for about ${s.session.minutes} minutes.`);
  const total = s.usage.read + s.usage.listen;
  const habit = total >= 3 ? (s.usage.listen > s.usage.read ? "You listen more than you read" : "You read more than you listen") : "";
  const weak = s.weakest.length ? `${s.weakest.slice(0, 2).join(" and ")} ${s.weakest.length > 1 ? "need" : "needs"} the most work` : "";
  if (habit && weak) out.push(`${habit}, and ${weak}.`);
  else if (habit || weak) out.push(`${habit || weak.charAt(0).toUpperCase() + weak.slice(1)}.`);
  while (out.length < 3) out.push(out.length === 0 ? "Answer more cards and Aperta will learn what works for you." : "Keep going: every answer makes this more accurate.");
  return out.slice(0, 3);
}
