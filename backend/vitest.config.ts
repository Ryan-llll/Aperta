import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/tests/**/*.test.ts"],
    setupFiles: ["src/tests/setup.ts"],
    globalSetup: ["src/tests/globalSetup.ts"],
    // Integration tests share one database, so test files run one after another.
    fileParallelism: false,
  },
});
