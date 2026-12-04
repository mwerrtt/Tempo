#!/usr/bin/env node
/**
 * Gelgit token denetimi (bağımlılık yok):
 *  1. Açık ve koyu temalar aynı anlamsal anahtarları taşır.
 *  2. Her renk değeri #RRGGBB biçimindedir (alfa yok; yarı saydamlık kompozit renk olarak verilir).
 *  3. a11y.pairs içindeki her gerçek ön plan/arka plan çifti her iki temada
 *     istenen WCAG oranını sağlar (metin 4.5, büyük metin ve metin dışı 3).
 * Kullanım: node design/tools/check-tokens.mjs [--table]
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const path = fileURLToPath(new URL('../tokens/gelgit.tokens.json', import.meta.url));
const tokens = JSON.parse(readFileSync(path, 'utf8'));
const showTable = process.argv.includes('--table');

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a, b) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

const flatten = (node, prefix = '', out = {}) => {
  for (const [key, value] of Object.entries(node)) {
    if (key.startsWith('$')) continue;
    const name = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && '$value' in value) out[name] = value.$value;
    else if (value && typeof value === 'object') flatten(value, name, out);
  }
  return out;
};

const errors = [];
const themes = Object.keys(tokens.color);
const flat = Object.fromEntries(themes.map((t) => [t, flatten(tokens.color[t])]));
const [first, ...rest] = themes;
for (const t of rest) {
  const a = Object.keys(flat[first]).sort();
  const b = Object.keys(flat[t]).sort();
  for (const k of a) if (!b.includes(k)) errors.push(`${t}: eksik anahtar ${k}`);
  for (const k of b) if (!a.includes(k)) errors.push(`${first}: eksik anahtar ${k}`);
}
for (const t of themes) {
  for (const [k, v] of Object.entries(flat[t])) {
    if (!/^#[0-9A-F]{6}$/.test(v)) errors.push(`${t}.${k}: "${v}" #RRGGBB (büyük harf) olmalı`);
  }
}

const rows = [];
for (const pair of tokens.a11y.pairs) {
  for (const t of themes) {
    const fg = flat[t][pair.fg];
    const bg = flat[t][pair.bg];
    if (!fg || !bg) {
      errors.push(`${t}: çift tanımsız rol kullanıyor (${pair.fg} / ${pair.bg})`);
      continue;
    }
    const ratio = contrast(fg, bg);
    const ok = ratio + 1e-9 >= pair.min;
    rows.push({ theme: t, ...pair, fgHex: fg, bgHex: bg, ratio, ok });
    if (!ok) errors.push(`${t}: ${pair.fg} ${fg} / ${pair.bg} ${bg} = ${ratio.toFixed(2)} < ${pair.min} (${pair.use})`);
  }
}

if (showTable) {
  // Her çift tek satır: rol adları, her temanın hex değeri ve oranı.
  console.log(`| Kullanım | Ön plan / arka plan | ${themes.map((t) => t).join(' | ')} | Eşik |`);
  console.log(`|---|---|${themes.map(() => '---').join('|')}|---|`);
  for (const pair of tokens.a11y.pairs) {
    const cells = themes.map((t) => {
      const r = rows.find((x) => x.theme === t && x.fg === pair.fg && x.bg === pair.bg);
      return r ? `${r.fgHex} / ${r.bgHex} **${r.ratio.toFixed(2)}**${r.ok ? '' : ' ✗'}` : '—';
    });
    console.log(`| ${pair.use} | \`${pair.fg}\` / \`${pair.bg}\` | ${cells.join(' | ')} | ${pair.min} |`);
  }
}

if (errors.length) {
  console.error(`Token denetimi başarısız (${errors.length}):\n- ${errors.join('\n- ')}`);
  process.exit(1);
}
console.log(`Token denetimi geçti: ${themes.length} tema, ${Object.keys(flat[first]).length} renk rolü, ${rows.length} kontrast çifti.`);
