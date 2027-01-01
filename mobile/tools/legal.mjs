/** `src/legal` metinlerini Node'da okur (tek kaynak uygulamadaki dosyadır). */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ts = require('typescript');
const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'legal');

const load = (name) => {
  const { outputText } = ts.transpileModule(readFileSync(join(dir, `${name}.ts`), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const module = { exports: {} };
  new Function('module', 'exports', 'require', 'process', outputText)(module, module.exports, (p) => load(p.replace('./', '')), process);
  return module.exports;
};
export const { LEGAL_DOCUMENTS, LEGAL_VERSIONS } = load('documents');
export const { publisher } = load('publisher');
