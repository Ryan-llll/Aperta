import { mockApi } from "./mock";
import type {
  ArmKey,
  CardReason,
  CardView,
  Learned,
  LectureDetail,
  LectureSummary,
  Progress,
  ReviewRating,
  SupportPref,
  UserProfile,
} from "./schemas";

export type NextCard = { card: CardView; armKey: ArmKey; reason: CardReason } | { card: null };

// Calls the backend and returns its JSON. Throws with the server's message on errors.
async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  const isJson = typeof init.body === "string";
  const res = await fetch(url, {
    credentials: "include",
    ...init,
    headers: isJson ? { "Content-Type": "application/json" } : undefined,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Request failed (${res.status})`);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

// Sends a POST, PATCH or DELETE with an optional JSON body.
function send<T>(method: string, url: string, body?: unknown): Promise<T> {
  return request<T>(url, { method, body: body === undefined ? undefined : JSON.stringify(body) });
}

const realApi = {
  // The logged-in user, or null.
  me: () => request<{ user: UserProfile }>("/api/auth/me").then((d) => d.user, () => null),
  // Starts a guest account.
  guest: () => send<{ user: UserProfile }>("POST", "/api/auth/guest").then((d) => d.user),
  // Creates an account (or upgrades the current guest).
  register: (email: string, password: string) =>
    send<{ user: UserProfile }>("POST", "/api/auth/register", { email, password }).then((d) => d.user),
  // Logs in with email and password.
  login: (email: string, password: string) =>
    send<{ user: UserProfile }>("POST", "/api/auth/login", { email, password }).then((d) => d.user),
  // Logs out.
  logout: () => send<void>("POST", "/api/auth/logout"),
  // Saves the onboarding answer.
  updateProfile: (body: { supportPrefs?: SupportPref[]; onboarded?: boolean }) =>
    send<{ user: UserProfile }>("PATCH", "/api/me/profile", body).then((d) => d.user),
  // What Aperta learned about the student.
  learned: () => request<Learned>("/api/me/learned"),
  // All stored data as a JSON file.
  exportData: () => fetch("/api/me/export", { credentials: "include" }).then((r) => r.blob()),
  // Deletes the account and all its data.
  deleteAccount: () => send<void>("DELETE", "/api/me"),
  // All study sets.
  lectures: () => request<{ lectures: LectureSummary[] }>("/api/lectures").then((d) => d.lectures),
  // One study set with everything in it.
  lecture: (id: string) => request<{ lecture: LectureDetail }>(`/api/lectures/${id}`).then((d) => d.lecture),
  // Uploads a file to build a new study set.
  upload: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<{ id: string }>("/api/lectures", { method: "POST", body: form });
  },
  // Deletes one study set.
  deleteLecture: (id: string) => send<void>("DELETE", `/api/lectures/${id}`),
  // The next flashcard to study in a set.
  nextCard: (lectureId: string) => request<NextCard>(`/api/study/next?lectureId=${encodeURIComponent(lectureId)}`),
  // Saves one flashcard answer.
  review: (cardId: string, rating: ReviewRating, armKey: ArmKey, ms: number) =>
    send<{ rootCause: { conceptId: string; name: string } | null }>("POST", "/api/study/review", { cardId, rating, armKey, ms }),
  // Due cards, mastered and weak concepts, what is up next.
  progress: () => request<Progress>("/api/study/progress"),
};

export type Api = typeof realApi;

// Demo mode (VITE_MOCK=1) swaps in the in-memory demo, with the same functions.
export const api: Api = import.meta.env.VITE_MOCK === "1" ? mockApi : realApi;

// Asks for the lecture every second until it is no longer processing. Returns a stop function.
export function pollLecture(id: string, onUpdate: (lecture: LectureDetail) => void, onError: (e: Error) => void) {
  let stopped = false;
  // Fetches once, then schedules the next fetch while still processing.
  const tick = async () => {
    try {
      const lecture = await api.lecture(id);
      if (stopped) return;
      onUpdate(lecture);
      if (lecture.status === "PROCESSING") setTimeout(tick, 1000);
    } catch (err) {
      if (!stopped) onError(err as Error);
    }
  };
  void tick();
  return () => {
    stopped = true;
  };
}
