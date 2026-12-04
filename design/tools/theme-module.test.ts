import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
// @ts-expect-error — düz JavaScript üreteç; tip bildirimi yok.
import { OUTPUT_PATH, TOKENS_PATH, renderThemeModule } from '../../mobile/tools/generate-theme.mjs';

describe('mobil tema modülü', () => {
  it('tokens.generated.ts token dosyasıyla güncel (npm run theme -w @tempo/mobile)', () => {
    const tokens = JSON.parse(readFileSync(TOKENS_PATH, 'utf8'));
    expect(readFileSync(OUTPUT_PATH, 'utf8')).toBe(renderThemeModule(tokens));
  });
});
