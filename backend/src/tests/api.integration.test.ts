/**
 * End-to-end API tests against a real PostgreSQL test database (TEST_DATABASE_URL).
 * They cover the auth flow, session security, data isolation between users,
 * the review loop (SM-2 + BKT + bandit + root cause) and account deletion.
 */
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { prisma } from "../data/db.js";
import { saveStudySet } from "../pipeline/save.js";
import type { Digest } from "../schemas.js";
import { clearSessionCache } from "../security/sessionCache.js";
import { hashToken } from "../security/sessions.js";
import { hasTestDatabase, resetDatabase, sessionCookie } from "./helpers.js";

const app = createApp();
const ORIGIN = "http://localhost:5173";
const t = (x: object) => ({ term: "t", text: "t", ...x });

// A tiny study set: Eigenvector needs Matrix, which needs Vector.
const chunks = [
  { idx: 0, label: "Page 1", text: "A vector is an arrow with a length and a direction." },
  { idx: 1, label: "Page 2", text: "A matrix is a grid of numbers arranged in rows and columns." },
  { idx: 2, label: "Page 3", text: "An eigenvector stays on its own line after the transformation." },
];
const digest: Digest = {
  title: "Mini algebra",
  docLanguage: "en",
  overview: "Vectors, matrices, eigenvectors.",
  keyTakeaways: ["One"],
  terms: [{ term: "Vector", simple: "An arrow", fr: t({}), ary: t({}), sourceIdx: 0, phrase: "vector" }],
  concepts: [
    { name: "Vector", definition: "Arrow", sourceIdx: 0, phrase: "vector" },
    { name: "Matrix", definition: "Grid", sourceIdx: 1, phrase: "matrix" },
    { name: "Eigenvector", definition: "Stays on its line", sourceIdx: 2, phrase: "eigenvector" },
  ],
  links: [
    { from: "Matrix", to: "Vector" },
    { from: "Eigenvector", to: "Matrix" },
  ],
  cards: [
    { concept: "Vector", heading: "Vector", bullets: ["b"], question: "Vector?", answer: "an arrow with a length", sourceIdx: 0, phrase: "an arrow with a length" },
    { concept: "Matrix", heading: "Matrix", bullets: ["b"], question: "Matrix?", answer: "a grid of numbers", sourceIdx: 1, phrase: "a grid of numbers" },
    { concept: "Eigenvector", heading: "Eigen", bullets: ["b"], question: "Eigen?", answer: "stays on its own line", sourceIdx: 2, phrase: "stays on its own line" },
  ],
};

/** A logged-in guest agent, plus their user id. */
async function guest() {
  const agent = request.agent(app);
  const res = await agent.post("/api/auth/guest").set("Origin", ORIGIN).expect(201);
  return { agent, userId: res.body.user.id as string };
}

/** Creates a ready study set owned by `userId`. */
async function studySetFor(userId: string) {
  const lecture = await prisma.lecture.create({
    data: { userId, fileHash: "h", filename: "mini.pdf", status: "PROCESSING", stage: "CHECKING", promptVersion: "test" },
  });
  await saveStudySet(lecture.id, userId, digest, chunks);
  return lecture.id;
}

describe.skipIf(!hasTestDatabase)("API with a real database", () => {
  beforeEach(resetDatabase);

  describe("Auth and sessions", () => {
    it("upgrades a guest in place and rotates the session on sign-up", async () => {
      const agent = request.agent(app);
      const g = await agent.post("/api/auth/guest").set("Origin", ORIGIN).expect(201);
      const guestToken = sessionCookie(g.headers["set-cookie"]);
      const reg = await agent.post("/api/auth/register").set("Origin", ORIGIN).send({ email: "Sara@Example.com", password: "long enough pw" }).expect(200);
      expect(reg.body.user).toMatchObject({ id: g.body.user.id, isGuest: false, email: "sara@example.com" });
      expect(sessionCookie(reg.headers["set-cookie"])).not.toBe(guestToken);
      expect(await prisma.session.count({ where: { tokenHash: hashToken(guestToken) } })).toBe(0);
    });

    it("stores only the hash of the session token", async () => {
      const res = await request(app).post("/api/auth/guest").expect(201);
      const token = sessionCookie(res.headers["set-cookie"]);
      const row = await prisma.session.findFirstOrThrow();
      expect(row.tokenHash).toBe(hashToken(token));
      expect(row.tokenHash).not.toBe(token);
      expect(String(res.headers["set-cookie"])).toMatch(/HttpOnly/i);
      expect(String(res.headers["set-cookie"])).toMatch(/SameSite=Lax/i);
    });

    it("gives the same answer for a wrong password and an unknown email", async () => {
      await request(app).post("/api/auth/register").send({ email: "a@b.co", password: "long enough pw" }).expect(201);
      const wrong = await request(app).post("/api/auth/login").send({ email: "a@b.co", password: "nope" }).expect(401);
      const unknown = await request(app).post("/api/auth/login").send({ email: "x@b.co", password: "nope" }).expect(401);
      expect(wrong.body.error).toBe(unknown.body.error);
    });

    it("logout and expired sessions both end access", async () => {
      const { agent } = await guest();
      await agent.get("/api/auth/me").expect(200);
      await agent.post("/api/auth/logout").set("Origin", ORIGIN).expect(204);
      await agent.get("/api/auth/me").expect(401);

      const other = await guest();
      await prisma.session.updateMany({ data: { lastSeenAt: new Date(Date.now() - 8 * 86_400_000) } });
      clearSessionCache(); // simulate the 60 s cache having expired
      await other.agent.get("/api/auth/me").expect(401);
    });

    it("rejects bad input with field details and never leaks a password hash", async () => {
      const bad = await request(app).post("/api/auth/register").send({ email: "nope", password: "short" }).expect(400);
      expect(Object.keys(bad.body.details)).toEqual(expect.arrayContaining(["email", "password"]));
      const ok = await request(app).post("/api/auth/register").send({ email: "c@d.co", password: "long enough pw" }).expect(201);
      expect(JSON.stringify(ok.body)).not.toMatch(/argon2|passwordHash/);
    });

    it("blocks state-changing requests from another site", async () => {
      await request(app).post("/api/auth/guest").set("Origin", "https://evil.example").expect(403);
    });
  });

  describe("Data isolation", () => {
    it("never lets one student read or change another student's data", async () => {
      const alice = await guest();
      const bob = await guest();
      const lectureId = await studySetFor(alice.userId);
      const aliceCard = await prisma.card.findFirstOrThrow({ where: { lectureId } });

      await bob.agent.get(`/api/lectures/${lectureId}`).expect(404);
      await bob.agent.get(`/api/study/next?lectureId=${lectureId}`).expect(404);
      await bob.agent.post("/api/study/review").set("Origin", ORIGIN).send({ cardId: aliceCard.id, outcome: "got", armKey: "full", ms: 10 }).expect(404);
      await bob.agent.delete(`/api/lectures/${lectureId}`).set("Origin", ORIGIN).expect(404);
      expect((await bob.agent.get("/api/lectures").expect(200)).body.lectures).toEqual([]);
      expect((await bob.agent.get("/api/study/progress").expect(200)).body.dueToday).toBe(0);
      const exported = await bob.agent.get("/api/me/export").expect(200);
      expect(exported.body.lectures).toEqual([]);
      expect(exported.body.cards).toEqual([]);

      await alice.agent.get(`/api/lectures/${lectureId}`).expect(200);
      expect(await prisma.card.count({ where: { id: aliceCard.id, reps: 0 } })).toBe(1); // Bob's review changed nothing
    });
  });

  describe("Study loop", () => {
    it("serves basics first, explains why, and queues a weak prerequisite after a miss", async () => {
      const alice = await guest();
      const lectureId = await studySetFor(alice.userId);

      const first = await alice.agent.get(`/api/study/next?lectureId=${lectureId}`).expect(200);
      expect(first.body.card.heading).toBe("Vector"); // teaching order: Vector before Matrix before Eigenvector
      expect(first.body.reason).toEqual({ kind: "new" });
      expect(first.body.dueLeft).toBe(3);

      const eigen = await prisma.card.findFirstOrThrow({ where: { lectureId, heading: "Eigen" } });
      const miss = await alice.agent.post("/api/study/review").set("Origin", ORIGIN).send({ cardId: eigen.id, outcome: "notyet", armKey: "full", ms: 900 }).expect(200);
      expect(miss.body.rootCause).toMatchObject({ name: "Matrix" });
      expect(miss.body.mastery.p).toBeLessThan(0.3);

      const next = await alice.agent.get(`/api/study/next?lectureId=${lectureId}`).expect(200);
      expect(next.body.card.heading).toBe("Matrix");
      expect(next.body.reason).toEqual({ kind: "root", missed: "Eigenvector", concept: "Matrix" });

      const arm = await prisma.banditArm.findUniqueOrThrow({ where: { userId_armKey: { userId: alice.userId, armKey: "full" } } });
      expect(arm.beta).toBeGreaterThan(arm.alpha - 0.5); // a miss counts as a failure for that format
      expect(await prisma.reviewLog.count({ where: { userId: alice.userId } })).toBe(1);
    });

    it("schedules a correct answer into the future and updates progress", async () => {
      const alice = await guest();
      const lectureId = await studySetFor(alice.userId);
      const vector = await prisma.card.findFirstOrThrow({ where: { lectureId, heading: "Vector" } });
      const res = await alice.agent.post("/api/study/review").set("Origin", ORIGIN).send({ cardId: vector.id, outcome: "got", armKey: "minimal", ms: 8000 }).expect(200);
      expect(new Date(res.body.nextDueAt).getTime()).toBeGreaterThan(Date.now());
      const progress = (await alice.agent.get("/api/study/progress").expect(200)).body;
      expect(progress.dueToday).toBe(2);
      expect(progress.week).toMatchObject({ reviewed: 1 });
      expect(progress.week.days).toHaveLength(7);
      expect(progress.sets[0]).toMatchObject({ concepts: 3, practiced: 1 });
    });

    it("rejects an invalid answer", async () => {
      const alice = await guest();
      await alice.agent.post("/api/study/review").set("Origin", ORIGIN).send({ cardId: "x", outcome: "maybe", armKey: "full", ms: 1 }).expect(400);
    });
  });

  describe("Learning profile and cached sessions", () => {
    it("records why, how fast and how mastery changed, and shows it only to its owner", async () => {
      const alice = await guest();
      const bob = await guest();
      const lectureId = await studySetFor(alice.userId);
      const vector = await prisma.card.findFirstOrThrow({ where: { lectureId, heading: "Vector" } });
      const res = await alice.agent.post("/api/study/review").set("Origin", ORIGIN).send({ cardId: vector.id, outcome: "got", armKey: "recall_first", ms: 2500 }).expect(200);
      expect(res.body).toMatchObject({ speed: "fast", rating: 4, intervalDays: 1, ms: 2500 });
      expect(res.body.mastery.p).toBeGreaterThan(res.body.mastery.from);

      const mine = (await alice.agent.get("/api/me/insights?tz=-60").expect(200)).body;
      expect(mine).toMatchObject({ sample: true, answersNeeded: 29 }); // too few answers: a labelled sample
      expect(mine.stats.formats).toHaveLength(3);
      const portrait = (await alice.agent.get("/api/me/portrait").expect(200)).body;
      expect(portrait.sample).toBe(true);
      expect(portrait.sentences).toHaveLength(3);
      await alice.agent.post("/api/me/usage").set("Origin", ORIGIN).send({ kind: "listen" }).expect(204);
      await alice.agent.post("/api/me/usage").set("Origin", ORIGIN).send({ kind: "shout" }).expect(400);
      expect((await alice.agent.get("/api/me/export").expect(200)).body.usage).toEqual({ readCount: 0, listenCount: 1 });
      const theirs = (await bob.agent.get("/api/me/insights").expect(200)).body;
      expect(theirs.answersNeeded).toBe(30);
      expect((await bob.agent.get("/api/me/export").expect(200)).body.usage).toEqual({ readCount: 0, listenCount: 0 });
    });

    it("a profile change is visible on the very next request, despite the session cache", async () => {
      const { agent } = await guest();
      await agent.get("/api/auth/me").expect(200); // warms the cache
      await agent.patch("/api/me/profile").set("Origin", ORIGIN).send({ name: "Salma", supportPrefs: ["focus"] }).expect(200);
      expect((await agent.get("/api/auth/me").expect(200)).body.user).toMatchObject({ name: "Salma", supportPrefs: ["focus"] });
    });

    it("logout is effective immediately, even while the session is cached", async () => {
      const { agent } = await guest();
      await agent.get("/api/auth/me").expect(200);
      await agent.post("/api/auth/logout").set("Origin", ORIGIN).expect(204);
      await agent.get("/api/auth/me").expect(401);
    });

    it("rejects unknown profile fields (no mass assignment)", async () => {
      const { agent, userId } = await guest();
      await agent.patch("/api/me/profile").set("Origin", ORIGIN).send({ isGuest: false, email: "x@y.z" }).expect(200);
      expect(await prisma.user.findUniqueOrThrow({ where: { id: userId } })).toMatchObject({ isGuest: true, email: null });
    });
  });

  describe("My data", () => {
    it("deleting the account removes every row that belonged to it", async () => {
      const alice = await guest();
      await studySetFor(alice.userId);
      await alice.agent.delete("/api/me").set("Origin", ORIGIN).expect(204);
      const counts = await Promise.all([prisma.user.count(), prisma.lecture.count(), prisma.card.count(), prisma.concept.count(), prisma.session.count()]);
      expect(counts).toEqual([0, 0, 0, 0, 0]);
    });
  });
});
