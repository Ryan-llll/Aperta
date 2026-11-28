import { createApp } from "./app.js";
import { config } from "./config.js";
import { prisma } from "./data/db.js";
import { deleteExpiredSessions } from "./security/sessions.js";

/** Starts the API on localhost and cleans up expired sessions every hour. */
async function main() {
  await prisma.$connect();
  await deleteExpiredSessions();
  setInterval(() => void deleteExpiredSessions().catch(console.error), 60 * 60 * 1000).unref();
  createApp().listen(config.PORT, "127.0.0.1", () => console.log(`Aperta API on http://localhost:${config.PORT}`));
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
