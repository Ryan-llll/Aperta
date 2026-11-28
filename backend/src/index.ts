import "dotenv/config";
import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import helmet from "helmet";
import {
  attachUser,
  logger,
  requestLogger,
  verifyOrigin,
} from "./auth/middleware.js";
import { authRouter } from "./auth/routes.js";
import { initWorkerQueue } from "./pipeline/worker.js";
import { lecturesRouter } from "./routes/lectures.js";
import { meRouter } from "./routes/me.js";
import { metricsRouter } from "./routes/metrics.js";
import { reviewRouter } from "./routes/review.js";

export function createApp() {
  const app = express();

  app.set("trust proxy", 1);

  app.use(helmet());
  app.use(
    cors({
      origin: process.env.FRONTEND_ORIGIN ?? "http://localhost:5173",
      credentials: true,
    })
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(verifyOrigin);
  app.use(attachUser);
  app.use(requestLogger);

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, service: "claro-api" });
  });

  app.use("/api/auth", authRouter);
  app.use("/api/me", meRouter);
  app.use("/api/lectures", lecturesRouter);
  app.use("/api/review", reviewRouter);
  app.use("/api/progress", (req, res, next) => {
    req.url = "/progress";
    reviewRouter(req, res, next);
  });
  app.use("/api/metrics", metricsRouter);

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message = err instanceof Error ? err.message : "Internal server error";
    logger.error({ err: message }, "Unhandled API error");
    res.status(500).json({ error: message });
  });

  return app;
}

const isMain = process.argv[1]?.endsWith("index.js") || process.argv[1]?.endsWith("index.ts");

if (isMain && process.env.NODE_ENV !== "test") {
  const port = Number(process.env.PORT ?? 4000);
  const app = createApp();

  initWorkerQueue()
    .then(() => {
      app.listen(port, () => {
        logger.info({ port }, "Claro API listening");
      });
    })
    .catch((err) => {
      logger.error({ err }, "Failed to start worker queue");
      process.exit(1);
    });
}
