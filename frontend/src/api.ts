import { mockApi } from "./mock";
import type {
  ArmKey,
  BridgeLangCode,
  CardView,
  LectureDetail,
  LectureSummary,
  MetricsResponse,
  ReviewRating,
  SupportPref,
  UserProfile,
} from "./schemas";

const IS_MOCK = import.meta.env.VITE_MOCK === "1";

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: "include",
    headers: {
      ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(errBody.error || `Request failed (${res.status})`);
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  async getMe(): Promise<UserProfile | null> {
    if (IS_MOCK) return mockApi.getMe();
    try {
      const data = await requestJson<{ user: UserProfile }>("/api/auth/me");
      return data.user;
    } catch {
      return null;
    }
  },

  async startGuest(): Promise<UserProfile> {
    if (IS_MOCK) return mockApi.startGuest();
    const data = await requestJson<{ user: UserProfile }>("/api/auth/guest", {
      method: "POST",
    });
    return data.user;
  },

  async register(email: string, password: string): Promise<UserProfile> {
    if (IS_MOCK) return mockApi.register(email);
    const data = await requestJson<{ user: UserProfile }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    return data.user;
  },

  async login(email: string, password: string): Promise<UserProfile> {
    if (IS_MOCK) return mockApi.login(email);
    const data = await requestJson<{ user: UserProfile }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    return data.user;
  },

  async logout(): Promise<void> {
    if (IS_MOCK) return mockApi.logout();
    await requestJson<void>("/api/auth/logout", { method: "POST" });
  },

  async updateProfile(payload: {
    supportPrefs?: SupportPref[];
    bridgeLangs?: BridgeLangCode[];
    consent?: boolean;
  }): Promise<UserProfile> {
    if (IS_MOCK) return mockApi.updateProfile(payload);
    const data = await requestJson<{ user: UserProfile }>("/api/me/profile", {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
    return data.user;
  },

  async exportMyData(): Promise<Blob> {
    if (IS_MOCK) {
      const user = await mockApi.getMe();
      return new Blob([JSON.stringify({ user, note: "Mock export" }, null, 2)], {
        type: "application/json",
      });
    }
    const res = await fetch("/api/me/export", { credentials: "include" });
    if (!res.ok) throw new Error("Failed to export data");
    return res.blob();
  },

  async deleteMyAccount(): Promise<void> {
    if (IS_MOCK) return mockApi.logout();
    await requestJson<void>("/api/me", { method: "DELETE" });
  },

  async listLectures(): Promise<LectureSummary[]> {
    if (IS_MOCK) return mockApi.listLectures();
    const data = await requestJson<{ lectures: LectureSummary[] }>("/api/lectures");
    return data.lectures;
  },

  async getLecture(id: string): Promise<LectureDetail> {
    if (IS_MOCK) return mockApi.getLecture(id);
    const data = await requestJson<{ lecture: LectureDetail }>(`/api/lectures/${id}`);
    return data.lecture;
  },

  async uploadLecture(
    file: File
  ): Promise<{ id: string; status: string; cacheHit: boolean }> {
    if (IS_MOCK) return mockApi.uploadLecture(file);
    const form = new FormData();
    form.append("file", file);
    return requestJson("/api/lectures", { method: "POST", body: form });
  },

  subscribeLectureEvents(
    id: string,
    onEvent: (ev: { status: string; error?: string | null; title?: string | null }) => void
  ): () => void {
    if (IS_MOCK) return mockApi.subscribeEvents(id, onEvent);
    const es = new EventSource(`/api/lectures/${id}/events`, { withCredentials: true });
    es.onmessage = (msg) => {
      try {
        const parsed = JSON.parse(msg.data);
        onEvent(parsed);
        if (parsed.status === "DONE" || parsed.status === "FAILED") {
          es.close();
        }
      } catch {
        // ignore malformed frame
      }
    };
    es.onerror = () => {
      es.close();
    };
    return () => es.close();
  },

  async deleteLecture(id: string): Promise<void> {
    if (IS_MOCK) return mockApi.deleteLecture(id);
    await requestJson<void>(`/api/lectures/${id}`, { method: "DELETE" });
  },

  async getNextReview(
    lectureId?: string
  ): Promise<{ card: CardView | null; armKey: ArmKey | null }> {
    if (IS_MOCK) return mockApi.getNextReview(lectureId);
    const q = lectureId ? `?lectureId=${encodeURIComponent(lectureId)}` : "";
    return requestJson(`/api/review/next${q}`);
  },

  async submitReview(
    cardId: string,
    rating: ReviewRating,
    armKey: ArmKey,
    ms: number
  ): Promise<void> {
    if (IS_MOCK) return mockApi.submitReview(cardId, rating, armKey, ms);
    await requestJson("/api/review", {
      method: "POST",
      body: JSON.stringify({ cardId, rating, armKey, ms }),
    });
  },

  async getProgress(): Promise<{
    dueToday: number;
    mastered: number;
    totalCards: number;
    weakTerms: Array<{ id: string; heading: string; lapses: number; lectureId: string }>;
    banditArms: Array<{ armKey: ArmKey; alpha: number; beta: number }>;
  }> {
    if (IS_MOCK) return mockApi.getProgress();
    return requestJson("/api/progress");
  },

  async getMetrics(): Promise<MetricsResponse> {
    if (IS_MOCK) return mockApi.getMetrics();
    return requestJson("/api/metrics");
  },
};
