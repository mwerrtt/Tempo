import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Database tests: migrations applied to an in-process Postgres (PGlite).
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  test: {
    include: ['tests/**/*.test.ts'],
    testTimeout: 30_000,
    hookTimeout: 120_000,
  },
});
