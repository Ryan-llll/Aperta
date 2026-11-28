import "dotenv/config";
import { z } from "zod";

/**
 * All settings come from environment variables (backend/.env), checked once at startup.
 * A wrong or missing value stops the server with a clear message instead of failing later.
 */
const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required (see backend/.env.example)"),
  FRONTEND_ORIGIN: z.string().url().default("http://localhost:5173"),
  // Optional at startup: only needed when a new file is uploaded.
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().min(1).default("gemini-2.5-flash"),
  // Used when the main model keeps failing (busy, rate-limited or not available).
  GEMINI_FALLBACK_MODEL: z.string().min(1).default("gemini-2.5-flash"),
});

export type Config = z.infer<typeof EnvSchema>;

function loadConfig(): Config {
  const parsed = EnvSchema.safeParse({
    ...process.env,
    DATABASE_URL: process.env.DATABASE_URL ?? (process.env.NODE_ENV === "test" ? "postgresql://test" : undefined),
  });
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Invalid configuration in backend/.env:\n${problems}`);
  }
  return parsed.data;
}

export const config = loadConfig();
export const isProduction = config.NODE_ENV === "production";
