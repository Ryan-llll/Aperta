import express from "express";
import helmet from "helmet";
import { config } from "./config.js";
import { authRouter } from "./routes/auth.js";
import { lecturesRouter } from "./routes/lectures.js";
import { meRouter } from "./routes/me.js";
import { studyRouter } from "./routes/study.js";
import { attachUser } from "./security/authenticate.js";
import { verifyOrigin } from "./security/csrf.js";
import { handleError, notFound } from "./security/httpErrors.js";
import { apiLimiter } from "./security/rateLimits.js";

/**
 * Builds the Express app (tests use it without opening a port).
 * Order matters: security headers → body size limit → rate limit → CSRF → session → routes → errors.
 */
export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(express.json({ limit: "100kb" }));
  if (config.NODE_ENV !== "test") app.use("/api", apiLimiter);
  app.use(verifyOrigin);
  app.use(attachUser);

  app.get("/api/health", (_req, res) => res.json({ ok: true }));
  app.use("/api/auth", authRouter);
  app.use("/api/me", meRouter);
  app.use("/api/lectures", lecturesRouter);
  app.use("/api/study", studyRouter);
  app.use("/api", () => {
    throw notFound("No such API route.");
  });
  app.use(handleError);
  return app;
}
