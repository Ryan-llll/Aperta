import crypto from "node:crypto";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

// A tiny in-memory stand-in for the database, so these tests need no PostgreSQL.
const store = {
  users: [] as any[],
  sessions: [] as any[],
  lectures: [] as any[],
};

vi.mock("../db.js", () => ({
  prisma: {
    user: {
      create: vi.fn(async ({ data }: any) => {
        const user = { id: `user_${store.users.length + 1}`, email: null, passwordHash: null, supportPrefs: [], onboarded: false, ...data };
        store.users.push(user);
        return user;
      }),
      findUnique: vi.fn(async ({ where }: any) => store.users.find((u) => u.email === where.email) ?? null),
      update: vi.fn(async ({ where, data }: any) => Object.assign(store.users.find((u) => u.id === where.id), data)),
    },
    session: {
      create: vi.fn(async ({ data }: any) => store.sessions.push({ id: `s${store.sessions.length}`, ...data })),
      findUnique: vi.fn(async ({ where }: any) => {
        const session = store.sessions.find((s) => s.tokenHash === where.tokenHash);
        return session ? { ...session, user: store.users.find((u) => u.id === session.userId) } : null;
      }),
      delete: vi.fn(async ({ where }: any) => {
        store.sessions = store.sessions.filter((s) => s.id !== where.id);
      }),
      deleteMany: vi.fn(async ({ where }: any) => {
        store.sessions = store.sessions.filter((s) => s.tokenHash !== where.tokenHash);
      }),
    },
    lecture: {
      findFirst: vi.fn(async ({ where }: any) => {
        const lecture = store.lectures.find((l) => l.id === where.id && l.userId === where.userId);
        return lecture ? { ...lecture, chunks: [], cards: [], concepts: [], links: [], _count: { cards: 0, concepts: 0 } } : null;
      }),
      deleteMany: vi.fn(async ({ where }: any) => {
        const before = store.lectures.length;
        store.lectures = store.lectures.filter((l) => !(l.id === where.id && l.userId === where.userId));
        return { count: before - store.lectures.length };
      }),
    },
    mastery: { findMany: vi.fn(async () => []) },
  },
}));

const { createApp } = await import("../index.js");

describe("Auth and user isolation", () => {
  beforeEach(() => {
    store.users = [];
    store.sessions = [];
    store.lectures = [];
  });

  it("starts a guest, upgrades it in place, logs out and logs back in", async () => {
    const agent = request.agent(createApp());
    const guest = await agent.post("/api/auth/guest").expect(201);
    expect(guest.body.user.isGuest).toBe(true);

    const account = { email: "student@aperta.app", password: "strongpassword123" };
    const upgraded = await agent.post("/api/auth/register").send(account).expect(200);
    expect(upgraded.body.user.id).toBe(guest.body.user.id);
    expect(upgraded.body.user.isGuest).toBe(false);

    await agent.post("/api/auth/logout").expect(204);
    await agent.get("/api/auth/me").expect(401);
    const login = await agent.post("/api/auth/login").send(account).expect(200);
    expect(login.body.user.id).toBe(guest.body.user.id);
  });

  it("stores only a hash of the session token", async () => {
    const res = await request(createApp()).post("/api/auth/guest").expect(201);
    const cookie = String(res.headers["set-cookie"]).match(/aperta_session=([^;]+)/)![1];
    expect(store.sessions[0].tokenHash).not.toBe(cookie);
    expect(store.sessions[0].tokenHash).toBe(crypto.createHash("sha256").update(cookie).digest("hex"));
  });

  it("rejects an expired session", async () => {
    store.users.push({ id: "u_old", email: "old@aperta.app", isGuest: false, supportPrefs: [], onboarded: true });
    const token = "expired_token";
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    store.sessions.push({ id: "s_old", userId: "u_old", tokenHash, expiresAt: new Date(Date.now() - 1000) });
    await request(createApp()).get("/api/auth/me").set("Cookie", [`aperta_session=${token}`]).expect(401);
  });

  it("returns 404 when user A asks for user B's study set", async () => {
    const app = createApp();
    const agentA = request.agent(app);
    const agentB = request.agent(app);
    await agentA.post("/api/auth/guest").expect(201);
    const userB = await agentB.post("/api/auth/guest").expect(201);
    store.lectures.push({ id: "lec_b", userId: userB.body.user.id, filename: "b.pdf", status: "READY", stage: "READY" });

    await agentA.get("/api/lectures/lec_b").expect(404);
    await agentA.delete("/api/lectures/lec_b").expect(404);
    await agentB.get("/api/lectures/lec_b").expect(200);
  });

  it("blocks a change request coming from another website", async () => {
    await request(createApp()).post("/api/auth/guest").set("Origin", "https://evil.example").expect(403);
  });
});
