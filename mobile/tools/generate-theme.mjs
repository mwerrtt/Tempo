#!/usr/bin/env node
/**
 * design/tokens/ritim.tokens.json → mobile/src/theme/tokens.generated.ts
 *
 * Token dosyası tek kaynaktır (ADR-055). Uygulama renk, yazı, ölçü ve hareket
 * değerlerini yalnızca bu üretilmiş modülden alır; ekranlar ham hex yazmaz.
 *
 *   node mobile/tools/generate-theme.mjs           # dosyayı yazar
 *   node mobile/tools/generate-theme.mjs --check   # güncel değilse çıkış 1
 *
 * Güncellik denetimi `npm test` içinde de çalışır (design/tools/theme-module.test.ts).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const TOKENS_PATH = fileURLToPath(new URL('../../design/tokens/ritim.tokens.json', import.meta.url));
export const OUTPUT_PATH = fileURLToPath(new URL('../src/theme/tokens.generated.ts', import.meta.url));

/** Yüklenen yazı yüzlerinin adları (@expo-google-fonts paket dışa aktarımlarıyla aynı). */
const FONT_FACES = {
  'Barlow Condensed': { 600: 'BarlowCondensed_600SemiBold', 700: 'BarlowCondensed_700Bold' },
  Barlow: { 400: 'Barlow_400Regular', 500: 'Barlow_500Medium', 600: 'Barlow_600SemiBold' },
};

const isToken = (node) => node !== null && typeof node === 'object' && '$value' in node;

/** `{ a: { $value: x } }` ağacını `{ a: x }` ağacına indirger; `$` ile başlayan meta alanlar atılır. */
function values(node) {
  if (node === null || typeof node !== 'object' || Array.isArray(node)) return node;
  if (isToken(node)) return node.$value;
  return Object.fromEntries(
    Object.entries(node)
      .filter(([key]) => !key.startsWith('$'))
      .map(([key, child]) => [key, values(child)]),
  );
}

const ms = (value) => {
  const match = /^(\d+)ms$/.exec(value);
  if (!match) throw new Error(`süre "Nms" biçiminde olmalı: ${value}`);
  return Number(match[1]);
};

export function buildTheme(tokens) {
  const color = values(tokens.color);
  const overlay = values(tokens.overlay);
  for (const scheme of ['light', 'dark']) {
    if (!color[scheme] || !overlay[scheme]) throw new Error(`${scheme} teması eksik`);
  }

  const families = values(tokens.typography.family);
  const fontFaces = new Set();
  const typography = Object.fromEntries(
    Object.entries(values(tokens.typography.scale)).map(([role, style]) => {
      const family = families[style.fontFamily]?.[0];
      const face = FONT_FACES[family]?.[style.fontWeight];
      if (!face) throw new Error(`${role}: ${family} ${style.fontWeight} için yazı yüzü tanımlı değil`);
      fontFaces.add(face);
      return [role, { fontFamily: face, fontSize: style.fontSize, lineHeight: style.lineHeight, letterSpacing: style.letterSpacing ?? 0 }];
    }),
  );

  const motion = values(tokens.motion);
  return {
    color,
    overlay,
    typography,
    fontFaces: [...fontFaces].sort(),
    textScaling: values(tokens.typography.textScaling),
    space: values(tokens.space),
    radius: values(tokens.radius),
    borderWidth: values(tokens.borderWidth),
    duration: Object.fromEntries(Object.entries(motion.duration).map(([k, v]) => [k, ms(v)])),
    easing: motion.easing,
    layout: values(tokens.layout),
    minTarget: values(tokens.a11y).minTarget,
  };
}

const literal = (value) => JSON.stringify(value, null, 2);

export function renderThemeModule(tokens) {
  const t = buildTheme(tokens);
  const meta = tokens.meta;
  const sections = [
    ['colors', t.color, 'Anlamsal renk rolleri; tema başına aynı anahtarlar.'],
    ['overlays', t.overlay, 'Alt sayfa ve diyalog arkası.'],
    ['typography', t.typography, 'Yazı rolleri. fontFamily, yüklenen yazı yüzünün adıdır.'],
    ['fontFaces', t.fontFaces, 'Açılış ekranı kapanmadan yüklenmesi gereken yazı yüzleri.'],
    ['textScaling', t.textScaling, 'Sistem yazı ölçeği sınırları.'],
    ['space', t.space, 'Boşluk ölçeği (pt).'],
    ['radius', t.radius, 'Köşe yarıçapları; öğe türüne göre değişir.'],
    ['borderWidth', t.borderWidth, 'Kenar kalınlıkları (pt).'],
    ['duration', t.duration, 'Hareket süreleri (ms).'],
    ['easing', t.easing, 'cubic-bezier katsayıları.'],
    ['layout', t.layout, 'Yerleşim ölçüleri.'],
    ['minTarget', t.minTarget, 'En küçük dokunma hedefi (pt / dp).'],
  ];
  return [
    '// ÜRETİLMİŞ DOSYA — elle düzenlemeyin.',
    `// Kaynak: design/tokens/ritim.tokens.json (${meta.direction} ${meta.version}, ${meta.date})`,
    '// Yeniden üretmek için: npm run theme -w @tempo/mobile',
    '',
    ...sections.flatMap(([name, value, doc]) => [`/** ${doc} */`, `export const ${name} = ${literal(value)} as const;`, '']),
  ].join('\n');
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const tokens = JSON.parse(readFileSync(TOKENS_PATH, 'utf8'));
  const next = renderThemeModule(tokens);
  if (process.argv.includes('--check')) {
    let current = '';
    try {
      current = readFileSync(OUTPUT_PATH, 'utf8');
    } catch {}
    if (current !== next) {
      console.error('tokens.generated.ts güncel değil: npm run theme -w @tempo/mobile');
      process.exit(1);
    }
    console.log('tokens.generated.ts güncel.');
  } else {
    writeFileSync(OUTPUT_PATH, next);
    console.log(`yazıldı: ${OUTPUT_PATH}`);
  }
}
