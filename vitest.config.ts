import { defineConfig } from "vitest/config";
import path from "node:path";
export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src"), "server-only": path.resolve(import.meta.dirname, "tests/empty.ts") } },
  test: { include: ["tests/**/*.test.ts"], fileParallelism: false, testTimeout: 30000, env: { DATABASE_URL: "postgres://postgres:postgres@localhost:5432/medousa_test", SESSION_SECRET: "test-secret-0123456789abcdefghijklmnopqrstuvwxyz" } },
});
