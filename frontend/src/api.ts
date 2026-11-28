import { mockApi } from "./mock";
import type {
  ArmKey,
  LearningInsights,
  Portrait,
  LectureDetail,
  LectureSummary,
  NextCard,
  Progress,
  Outcome,
  ReviewResult,
  SupportPref,
  UserProfile,
} from "./schemas";

/** An API error with the HTTP status, so screens can react (401 → log in, 404 → not found). */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
  }
}

/** A calm message for an error that came without one (never a raw status dump). */
function friendlyStatus(status: number): string {
  if (status === 401) return "Please log in again.";
  if (status === 404) return "We could not find that.";
  if (status === 429) return "That was a lot at once. Please wait a moment and try again.";
  if (status >= 500) return "Aperta's server is not answering right now. Is the backend running?";
  return "Something went wrong. Please try again.";
}

/** Calls the backend (same origin through the Vite proxy) and returns its JSON. */
async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  const isJson = typeof init.body === "string";
  let res: Response;
  try {
    res = await fetch(url, { credentials: "same-origin", ...init, headers: isJson ? { "Content-Type": "application/json" } : undefined });
  } catch {
    throw new ApiError(0, "Cannot reach Aperta. Is the backend running?");
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(res.status, typeof body.error === "string" ? body.error : friendlyStatus(res.status));
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

const send = <T>(method: string, url: string, body?: unknown) =>
  request<T>(url, { method, body: body === undefined ? undefined : JSON.stringify(body) }).finally(invalidateAll);

/**
 * Shared GET cache. Several components asking for the same URL at the same time share one
 * request (in-flight dedupe), and a result is reused for a few seconds. Any POST/PATCH/DELETE
 * clears the cache, so screens never show data older than the last change.
 */
const CACHE_MS = 5000;
const cache = new Map<string, { at: number; promise: Promise<unknown> }>();

function cached<T>(url: string): Promise<T> {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.promise as Promise<T>;
  const promise = request<T>(url).catch((err) => {
    cache.delete(url);
    throw err;
  });
  cache.set(url, { at: Date.now(), promise });
  return promise;
}

/** Forgets every cached GET (called after any change). */
export function invalidateAll() {
  cache.clear();
}

const realApi = {
  me: () => cached<{ user: UserProfile }>("/api/auth/me").then((d) => d.user, () => null),
  guest: () => send<{ user: UserProfile }>("POST", "/api/auth/guest").then((d) => d.user),
  register: (email: string, password: string) => send<{ user: UserProfile }>("POST", "/api/auth/register", { email, password }).then((d) => d.user),
  login: (email: string, password: string) => send<{ user: UserProfile }>("POST", "/api/auth/login", { email, password }).then((d) => d.user),
  logout: () => send<void>("POST", "/api/auth/logout"),
  updateProfile: (body: { supportPrefs?: SupportPref[]; onboarded?: boolean; name?: string | null }) =>
    send<{ user: UserProfile }>("PATCH", "/api/me/profile", body).then((d) => d.user),
  insights: (tz = new Date().getTimezoneOffset()) => cached<LearningInsights>(`/api/me/insights?tz=${tz}`),
  portrait: (tz = new Date().getTimezoneOffset()) => cached<Portrait>(`/api/me/portrait?tz=${tz}`),
  // Fire and forget: a lost count only makes the profile slightly less exact.
  usage: (kind: "read" | "listen") => send<void>("POST", "/api/me/usage", { kind }).catch(() => undefined),
  exportData: async () => {
    const res = await fetch("/api/me/export", { credentials: "same-origin" });
    if (!res.ok) throw new ApiError(res.status, "Could not export your data.");
    return res.blob();
  },
  deleteAccount: () => send<void>("DELETE", "/api/me"),
  lectures: () => cached<{ lectures: LectureSummary[] }>("/api/lectures").then((d) => d.lectures),
  lecture: (id: string) => request<{ lecture: LectureDetail }>(`/api/lectures/${encodeURIComponent(id)}`).then((d) => d.lecture),
  upload: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<{ id: string }>("/api/lectures", { method: "POST", body: form }).finally(invalidateAll);
  },
  deleteLecture: (id: string) => send<void>("DELETE", `/api/lectures/${encodeURIComponent(id)}`),
  nextCard: (lectureId: string) => request<NextCard>(`/api/study/next?lectureId=${encodeURIComponent(lectureId)}`),
  review: (cardId: string, outcome: Outcome, armKey: ArmKey, ms: number) =>
    send<ReviewResult>("POST", "/api/study/review", { cardId, outcome, armKey, ms: Math.min(Math.round(ms), 600_000) }),
  progress: () => cached<Progress>("/api/study/progress"),
};

export type Api = typeof realApi;

/** Demo mode (VITE_MOCK=1) swaps in an in-memory backend with exactly the same functions. */
export const isDemoMode = import.meta.env.VITE_MOCK === "1";
export const api: Api = isDemoMode ? mockApi : realApi;

/** Polls a lecture every second until it is no longer processing. Returns a stop function. */
export function pollLecture(id: string, onUpdate: (lecture: LectureDetail) => void, onError: (e: Error) => void) {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tick = async () => {
    try {
      const lecture = await api.lecture(id);
      if (stopped) return;
      onUpdate(lecture);
      if (lecture.status === "PROCESSING") timer = setTimeout(tick, 1000);
    } catch (err) {
      if (!stopped) onError(err as Error);
    }
  };
  void tick();
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
