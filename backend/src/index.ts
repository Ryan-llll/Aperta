import "dotenv/config";
import express, { type NextFunction, type Request, type Response } from "express";
import helmet from "helmet";
import multer from "multer";
import { attachUser, verifyOrigin } from "./auth/middleware.js";
import { authRouter } from "./routes/auth.js";
import { lecturesRouter } from "./routes/lectures.js";
import { meRouter } from "./routes/me.js";
import { studyRouter } from "./routes/study.js";

// Builds the Express app. Tests call this without starting a server.
export function createApp() {
  const app = express();
  app.use(helmet());
  app.use(express.json({ limit: "1mb" }));
  app.use(verifyOrigin);
  app.use(attachUser);

  app.use("/api/auth", authRouter);
  app.use("/api/me", meRouter);
  app.use("/api/lectures", lecturesRouter);
  app.use("/api/study", studyRouter);
  app.use(handleError);
  return app;
}

// Last stop for any error thrown in a route. Upload problems get a clear 400, the rest a 500.
function handleError(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof multer.MulterError) {
    res.status(400).json({ error: "Please upload one file of 10 MB or less." });
    return;
  }
  console.error(err);
  res.status(500).json({ error: "Something went wrong on our side." });
}

if (process.env.NODE_ENV !== "test") {
  const port = Number(process.env.PORT ?? 4000);
  createApp().listen(port, () => console.log(`Aperta API on http://localhost:${port}`));
}
