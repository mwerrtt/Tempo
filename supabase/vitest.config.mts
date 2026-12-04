import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Database tests: in-process Postgres (PGlite) by default; a real server when
// TEMPO_DB_URL is set (see tests/harness.ts and tests/global-setup.ts).
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  test: {
    include: ['tests/**/*.test.ts'],
    globalSetup: ['tests/global-setup.ts'],
    testTimeout: 30_000,
    hookTimeout: 120_000,
  },
});
