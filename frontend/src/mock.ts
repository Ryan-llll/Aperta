import sampleFixture from "../../fixtures/sample-digest.json";
import type {
  ArmKey,
  CardView,
  Digest,
  LectureDetail,
  LectureSummary,
  MetricsResponse,
  ReviewRating,
  UserProfile,
} from "./schemas";

let mockUser: UserProfile | null = null;

const sampleDigest: Digest = {
  title: sampleFixture.title,
  docLanguage: sampleFixture.docLanguage,
  overview: sampleFixture.overview,
  keyTakeaways: sampleFixture.keyTakeaways,
  glossary: sampleFixture.glossary as Digest["glossary"],
  cards: sampleFixture.cards as Digest["cards"],
};

const mockCards: CardView[] = sampleFixture.cards.map((c, i) => ({
  id: `card_demo_${i + 1}`,
  lectureId: "lec_demo_01",
  heading: c.heading,
  bullets: c.bullets,
  question: c.question,
  answer: c.answer,
  sourceIdx: c.sourceIdx,
  dueAt: new Date(Date.now() - 60_000).toISOString(),
  intervalDays: 0,
  ease: 2.5,
  reps: 0,
  lapses: 0,
}));

const secondLectureDigest: Digest = {
  title: "Linear Algebra: Eigenvalues & Transformations",
  docLanguage: "en",
  overview:
    "When a matrix transforms space, most vectors change direction. Eigenvectors are the special directions that only get stretched or squished, and their eigenvalues tell you by how much.",
  keyTakeaways: [
    "Eigenvectors keep their span (direction) after a linear transformation.",
    "The eigenvalue λ is the scaling factor along that eigenvector.",
    "Found by solving det(A - λI) = 0.",
  ],
  glossary: [
    {
      term: "Eigenvector",
      simpleExplanation:
        "A non-zero vector whose direction stays on the same line when a matrix multiplies it.",
      translations: [
        {
          lang: "fr",
          term: "Vecteur propre",
          explanation:
            "Un vecteur non nul dont la direction ne change pas lors d'une transformation linéaire.",
          verified: true,
        },
        {
          lang: "ary",
          term: "Eigenvector (Ittijah sabit)",
          explanation:
            "Wahad l-vecteur li melli katdarbo f matrice, kaybqa f nafs l-khat w kaytbeddel ghir t-tol dyalo.",
          verified: true,
        },
      ],
      sourceIdx: [0],
    },
  ],
  cards: [
    {
      heading: "Eigenvalue Equation",
      bullets: ["Av = λv", "v is non-zero eigenvector", "λ is scalar eigenvalue"],
      question: "What does Av = λv mean geometrically?",
      answer: "Applying matrix A to vector v only scales v by λ without rotating it off its line.",
      sourceIdx: [0],
    },
  ],
};

const mockLectures: LectureDetail[] = [
  {
    id: "lec_demo_01",
    filename: "bio101-cellular-respiration.pptx",
    title: sampleDigest.title,
    status: "DONE",
    error: null,
    groundingPct: 100,
    tokensIn: 1420,
    tokensOut: 680,
    ms: 1840,
    createdAt: new Date().toISOString(),
    langKey: "ary,fr",
    digest: sampleDigest,
    chunks: sampleFixture.chunks,
    cards: mockCards,
  },
  {
    id: "lec_demo_02",
    filename: "math204-eigenvalues.pdf",
    title: secondLectureDigest.title,
    status: "DONE",
    error: null,
    groundingPct: 100,
    tokensIn: 980,
    tokensOut: 410,
    ms: 1320,
    createdAt: new Date(Date.now() - 86_400_000).toISOString(),
    langKey: "ary,fr",
    digest: secondLectureDigest,
    chunks: [
      {
        idx: 0,
        label: "Page 1",
        text: "Linear Transformations and Eigenvectors: For a square matrix A, a non-zero vector v is an eigenvector if Av = λv for some scalar eigenvalue λ.",
      },
    ],
    cards: [],
  },
];

let mockArms: Array<{ armKey: ArmKey; alpha: number; beta: number }> = [
  { armKey: "full", alpha: 3.5, beta: 2.0 },
  { armKey: "recall_first", alpha: 2.5, beta: 2.0 },
  { armKey: "minimal", alpha: 2.0, beta: 2.5 },
];

export const mockApi = {
  async getMe(): Promise<UserProfile | null> {
    return mockUser;
  },
  async startGuest(): Promise<UserProfile> {
    mockUser = {
      id: "guest_demo_01",
      email: null,
      isGuest: true,
      supportPrefs: ["language", "reading"],
      bridgeLangs: ["fr", "ary"],
      consentAt: null,
      createdAt: new Date().toISOString(),
    };
    return mockUser;
  },
  async register(email: string): Promise<UserProfile> {
    mockUser = {
      id: mockUser?.id ?? "user_demo_01",
      email,
      isGuest: false,
      supportPrefs: mockUser?.supportPrefs ?? ["language", "reading"],
      bridgeLangs: mockUser?.bridgeLangs ?? ["fr", "ary"],
      consentAt: mockUser?.consentAt ?? null,
      createdAt: mockUser?.createdAt ?? new Date().toISOString(),
    };
    return mockUser;
  },
  async login(email: string): Promise<UserProfile> {
    mockUser = {
      id: "user_demo_01",
      email,
      isGuest: false,
      supportPrefs: ["language", "reading"],
      bridgeLangs: ["fr", "ary"],
      consentAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
    return mockUser;
  },
  async logout(): Promise<void> {
    mockUser = null;
  },
  async updateProfile(data: Partial<UserProfile> & { consent?: boolean }): Promise<UserProfile> {
    const base = mockUser ?? (await this.startGuest());
    mockUser = {
      ...base,
      supportPrefs: data.supportPrefs ?? base.supportPrefs,
      bridgeLangs: data.bridgeLangs ?? base.bridgeLangs,
      consentAt: data.consent ? new Date().toISOString() : base.consentAt,
    };
    return mockUser;
  },
  async listLectures(): Promise<LectureSummary[]> {
    return mockLectures.map(({ digest: _d, chunks: _c, cards: _ca, langKey: _l, ...summary }) => summary);
  },
  async getLecture(id: string): Promise<LectureDetail> {
    return mockLectures.find((l) => l.id === id) ?? mockLectures[0];
  },
  async uploadLecture(file: File): Promise<{ id: string; status: string; cacheHit: boolean }> {
    const id = `lec_mock_${Date.now()}`;
    mockLectures.unshift({
      ...mockLectures[0],
      id,
      filename: file.name,
      title: file.name.replace(/\.[^.]+$/, ""),
      status: "QUEUED",
      createdAt: new Date().toISOString(),
    });
    return { id, status: "QUEUED", cacheHit: false };
  },
  subscribeEvents(id: string, onEvent: (ev: { status: string; error?: string | null }) => void) {
    const stages = ["PARSING", "GENERATING", "VALIDATING", "DONE"];
    let i = 0;
    const timer = setInterval(() => {
      const status = stages[i++];
      const lec = mockLectures.find((l) => l.id === id);
      if (lec) lec.status = status as LectureDetail["status"];
      onEvent({ status });
      if (status === "DONE" || i >= stages.length) {
        clearInterval(timer);
      }
    }, 650);
    return () => clearInterval(timer);
  },
  async deleteLecture(id: string): Promise<void> {
    const idx = mockLectures.findIndex((l) => l.id === id);
    if (idx >= 0) mockLectures.splice(idx, 1);
  },
  async getNextReview(lectureId?: string): Promise<{ card: CardView | null; armKey: ArmKey | null }> {
    const now = Date.now();
    const due = mockCards.find(
      (c) => (!lectureId || c.lectureId === lectureId) && new Date(c.dueAt).getTime() <= now
    );
    if (!due) return { card: null, armKey: null };
    const sorted = [...mockArms].sort(
      (a, b) => b.alpha / (b.alpha + b.beta) - a.alpha / (a.alpha + a.beta)
    );
    return { card: due, armKey: sorted[0].armKey };
  },
  async submitReview(cardId: string, rating: ReviewRating, armKey: ArmKey, _ms?: number): Promise<void> {
    const card = mockCards.find((c) => c.id === cardId);
    if (card) {
      card.reps += 1;
      card.intervalDays = rating === 1 ? 1 : card.reps === 1 ? 1 : 6;
      if (rating === 1) card.lapses += 1;
      card.dueAt = new Date(Date.now() + card.intervalDays * 86_400_000).toISOString();
    }
    const reward = rating >= 3 ? 1 : 0;
    mockArms = mockArms.map((a) =>
      a.armKey === armKey ? { ...a, alpha: a.alpha + reward, beta: a.beta + (1 - reward) } : a
    );
  },
  async getProgress() {
    const now = Date.now();
    return {
      dueToday: mockCards.filter((c) => new Date(c.dueAt).getTime() <= now).length,
      mastered: mockCards.filter((c) => c.intervalDays >= 21).length,
      totalCards: mockCards.length,
      weakTerms: mockCards
        .filter((c) => c.lapses > 0)
        .map((c) => ({
          id: c.id,
          heading: c.heading,
          lapses: c.lapses,
          lectureId: c.lectureId,
        })),
      banditArms: mockArms,
    };
  },
  async getMetrics(): Promise<MetricsResponse> {
    return {
      totalRequests: 48,
      p50Ms: 24,
      p95Ms: 112,
      totalLectures: mockLectures.length,
      doneLectures: mockLectures.filter((l) => l.status === "DONE").length,
      cacheHitRate: 33.3,
      avgGroundingPct: 100,
      avgLectureMs: 1840,
      estimatedCostPerLectureUsd: 0.00062,
    };
  },
};
