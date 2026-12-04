import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Design checks: the preview's data and token CSS are generated from the
// engine and the token file; a stale copy fails here.
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  test: {
    include: ['tools/**/*.test.ts'],
  },
});
