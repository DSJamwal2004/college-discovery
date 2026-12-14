import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    fileParallelism: false, // integration tests share one database
    testTimeout: 30_000,
    setupFiles: ["tests/setup.ts"],
    // Tests never touch the development or production database.
    env: { DATABASE_URL: process.env.TEST_DATABASE_URL ?? "postgresql://admitiq@localhost:5433/admitiq_test", AI_PROVIDER: "", NEXTAUTH_SECRET: "test-secret" },
    hookTimeout: 60_000,
  },
});
