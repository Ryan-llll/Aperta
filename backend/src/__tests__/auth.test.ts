import crypto from "node:crypto";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

// In-memory store mocking Prisma for fast, deterministic CI tests
const store = {
  users: [] as Array<{
    id: string;
    email: string | null;
    passwordHash: string | null;
    isGuest: boolean;
    supportPrefs: string[];
    bridgeLangs: string[];
    consentAt: Date | null;
    createdAt: Date;
    lastSeenAt: Date;
  }>,
  sessions: [] as Array<{
    id: string;
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }>,
  lectures: [] as Array<{
    id: string;
    userId: string;
    fileHash: string;
    filename: string;
    title: string | null;
    status: string;
    error: string | null;
    promptVersion: string;
    langKey: string;
    digestJson: unknown;
    groundingPct: number | null;
    tokensIn: number | null;
    tokensOut: number | null;
    ms: number | null;
    createdAt: Date;
  }>,
};

vi.mock("../db.js", () => ({
  prisma: {
    user: {
      create: vi.fn(async ({ data }) => {
        const u = {
          id: `user_${store.users.length + 1}`,
          email: data.email ?? null,
          passwordHash: data.passwordHash ?? null,
          isGuest: data.isGuest ?? true,
          supportPrefs: data.supportPrefs ?? [],
          bridgeLangs: data.bridgeLangs ?? [],
          consentAt: data.consentAt ?? null,
          createdAt: new Date(),
          lastSeenAt: new Date(),
        };
        store.users.push(u);
        return u;
      }),
      findUnique: vi.fn(async ({ where }) => {
        if (where.email) return store.users.find((u) => u.email === where.email) ?? null;
        if (where.id) return store.users.find((u) => u.id === where.id) ?? null;
        return null;
      }),
      update: vi.fn(async ({ where, data }) => {
        const u = store.users.find((x) => x.id === where.id);
        if (!u) throw new Error("User not found");
        Object.assign(u, data);
        return u;
      }),
      delete: vi.fn(async ({ where }) => {
        const idx = store.users.findIndex((x) => x.id === where.id);
        if (idx >= 0) store.users.splice(idx, 1);
      }),
    },
    session: {
      create: vi.fn(async ({ data }) => {
        const s = { id: `sess_${store.sessions.length + 1}`, ...data };
        store.sessions.push(s);
        return s;
      }),
      findUnique: vi.fn(async ({ where }) => {
        const s = store.sessions.find((x) => x.tokenHash === where.tokenHash);
        if (!s) return null;
        const user = store.users.find((u) => u.id === s.userId);
        return user ? { ...s, user } : null;
      }),
      delete: vi.fn(async ({ where }) => {
        const idx = store.sessions.findIndex((x) => x.id === where.id);
        if (idx >= 0) store.sessions.splice(idx, 1);
      }),
      deleteMany: vi.fn(async ({ where }) => {
        store.sessions = store.sessions.filter((x) => x.tokenHash !== where.tokenHash);
      }),
    },
    lecture: {
      findMany: vi.fn(async ({ where }) =>
        store.lectures.filter((l) => l.userId === where.userId)
      ),
      findFirst: vi.fn(async ({ where }) => {
        const l = store.lectures.find(
          (x) => x.id === where.id && x.userId === where.userId
        );
        return l ? { ...l, chunks: [], cards: [] } : null;
      }),
      deleteMany: vi.fn(async ({ where }) => {
        const before = store.lectures.length;
        store.lectures = store.lectures.filter(
          (x) => !(x.id === where.id && x.userId === where.userId)
        );
        return { count: before - store.lectures.length };
      }),
    },
  },
}));

const { createApp } = await import("../index.js");

describe("Auth & User Isolation", () => {
  beforeEach(() => {
    store.users = [];
    store.sessions = [];
    store.lectures = [];
  });

  it("creates a guest session, upgrades to registered user, logs out, and logs back in", async () => {
    const app = createApp();
    const agent = request.agent(app);

    const guestRes = await agent.post("/api/auth/guest").expect(201);
    expect(guestRes.body.user.isGuest).toBe(true);
    const guestId = guestRes.body.user.id;

    const regRes = await agent
      .post("/api/auth/register")
      .send({ email: "student@claro.edu", password: "strongpassword123" })
      .expect(200);

    expect(regRes.body.user.id).toBe(guestId); // Same user upgraded in-place
    expect(regRes.body.user.isGuest).toBe(false);

    await agent.post("/api/auth/logout").expect(204);
    await agent.get("/api/auth/me").expect(401);

    const loginRes = await agent
      .post("/api/auth/login")
      .send({ email: "student@claro.edu", password: "strongpassword123" })
      .expect(200);
    expect(loginRes.body.user.id).toBe(guestId);
  });

  it("rejects expired sessions", async () => {
    const app = createApp();
    const user = {
      id: "user_expired",
      email: "exp@claro.edu",
      passwordHash: null,
      isGuest: false,
      supportPrefs: [],
      bridgeLangs: ["fr"],
      consentAt: null,
      createdAt: new Date(),
      lastSeenAt: new Date(),
    };
    store.users.push(user);

    const rawToken = "expired_raw_token_123";
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    store.sessions.push({
      id: "sess_exp",
      userId: user.id,
      tokenHash,
      expiresAt: new Date(Date.now() - 10_000),
    });

    await request(app)
      .get("/api/auth/me")
      .set("Cookie", [`claro_session=${rawToken}`])
      .expect(401);
  });

  it("enforces user isolation: User A gets 404 on User B's lecture", async () => {
    const app = createApp();
    const agentA = request.agent(app);
    const agentB = request.agent(app);

    await agentA.post("/api/auth/guest").expect(201);
    const userB = await agentB.post("/api/auth/guest").expect(201);

    store.lectures.push({
      id: "lec_secret_b",
      userId: userB.body.user.id,
      fileHash: "abc",
      filename: "secret.pdf",
      title: "Secret B",
      status: "DONE",
      error: null,
      promptVersion: "v2.0",
      langKey: "ary,fr",
      digestJson: null,
      groundingPct: 100,
      tokensIn: 10,
      tokensOut: 10,
      ms: 100,
      createdAt: new Date(),
    });

    await agentA.get("/api/lectures/lec_secret_b").expect(404);
    await agentA.delete("/api/lectures/lec_secret_b").expect(404);
    await agentB.get("/api/lectures/lec_secret_b").expect(200);
  });
});
