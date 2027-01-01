#!/usr/bin/env node
/** Mağaza derlemesi öncesi denetim: `npm run release:check -w @tempo/mobile`. */
import { createRequire } from 'node:module';

import { LEGAL_VERSIONS } from './legal.mjs';

const { releaseProblems } = createRequire(import.meta.url)('../release/requirements.js');
const latest = Object.values(LEGAL_VERSIONS).sort().at(-1);
const problems = releaseProblems(process.env, latest);
if (problems.length) {
  console.error('Mağaza derlemesi hazır değil:\n' + problems.map((p) => `  - ${p}`).join('\n') + '\nAyrıntı: docs/RELEASE_PLAN.md');
  process.exit(1);
}
console.log('Yayın ayarları tamam. Sıradaki adımlar: docs/RELEASE_PLAN.md');
