import { Router } from "express";
import { prisma } from "../db.js";

export const metricsRouter = Router();

// Price per 1M tokens (USD) for gemini-2.5-flash; update from official pricing page.
const INPUT_COST_PER_M = 0.15;
const OUTPUT_COST_PER_M = 0.60;

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

metricsRouter.get("/", async (_req, res, next) => {
  try {
    const [logs, lectures] = await Promise.all([
      prisma.requestLog.findMany({
        orderBy: { at: "desc" },
        take: 1000,
        select: { ms: true, cacheHit: true },
      }),
      prisma.lecture.findMany({
        select: {
          status: true,
          groundingPct: true,
          ms: true,
          tokensIn: true,
          tokensOut: true,
        },
      }),
    ]);

    const durations = logs.map((l) => l.ms).sort((a, b) => a - b);
    const totalRequests = logs.length;
    const cacheHits = logs.filter((l) => l.cacheHit).length;

    const done = lectures.filter((l) => l.status === "DONE");
    const grounded = done.filter((l) => typeof l.groundingPct === "number");
    const withMs = done.filter((l) => typeof l.ms === "number");
    const withTokens = done.filter(
      (l) => typeof l.tokensIn === "number" && typeof l.tokensOut === "number"
    );

    const avgGroundingPct =
      grounded.length > 0
        ? Number(
            (
              grounded.reduce((s, l) => s + (l.groundingPct ?? 0), 0) / grounded.length
            ).toFixed(1)
          )
        : null;

    const avgLectureMs =
      withMs.length > 0
        ? Math.round(withMs.reduce((s, l) => s + (l.ms ?? 0), 0) / withMs.length)
        : null;

    const estimatedCostPerLectureUsd =
      withTokens.length > 0
        ? Number(
            (
              withTokens.reduce(
                (s, l) =>
                  s +
                  ((l.tokensIn ?? 0) / 1_000_000) * INPUT_COST_PER_M +
                  ((l.tokensOut ?? 0) / 1_000_000) * OUTPUT_COST_PER_M,
                0
              ) / withTokens.length
            ).toFixed(5)
          )
        : null;

    res.json({
      totalRequests,
      p50Ms: percentile(durations, 50),
      p95Ms: percentile(durations, 95),
      totalLectures: lectures.length,
      doneLectures: done.length,
      cacheHitRate:
        totalRequests > 0 ? Number(((cacheHits / totalRequests) * 100).toFixed(1)) : 0,
      avgGroundingPct,
      avgLectureMs,
      estimatedCostPerLectureUsd,
    });
  } catch (err) {
    next(err);
  }
});
