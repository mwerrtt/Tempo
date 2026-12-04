#!/usr/bin/env node
/**
 * Marka SVG'lerinden (design/brand) mobil uygulamanın PNG varlıklarını üretir:
 *   icon.png                  1024, derin deniz kare (app-icon-1024.svg). Köşeleri işletim sistemi yuvarlar.
 *   splash-icon.png           1024, saydam, açık zemin işareti (tempo-mark-light.svg)
 *   splash-icon-dark.png      1024, saydam, koyu zemin işareti (tempo-mark-dark.svg)
 *   android-icon-foreground   1024, saydam, koyu zemin işareti; uyarlanabilir simgenin güvenli alanında (%60)
 *   android-icon-monochrome   1024, saydam, tek renk işaret (Android 13+ temalı simge)
 * Expo diğer boyutları derlemede bu dosyalardan üretir. Renkler SVG'lerden gelir; burada renk seçilmez.
 *
 * Kullanım: node design/tools/render-app-icons.mjs   (Chrome yolu: CHROME ortam değişkeni)
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const brand = fileURLToPath(new URL('../brand/', import.meta.url));
const out = fileURLToPath(new URL('../../mobile/assets/', import.meta.url));
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
if (!existsSync(chrome)) {
  console.error(`Chrome bulunamadı: ${chrome} (CHROME ortam değişkeniyle verin)`);
  process.exit(1);
}

const svg = (name) => readFileSync(join(brand, name), 'utf8');
/** İşaretin içini (<title> hariç) alır; boyutu ve konumu sayfa belirler. */
const inner = (source) => source.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/<title>[\s\S]*?<\/title>/, '');
const monochrome = (source) => inner(source).replace(/(fill|stroke)="#[0-9A-Fa-f]{6}"/g, '$1="#FFFFFF"');

const jobs = [
  { file: 'icon.png', body: svg('app-icon-1024.svg').replace(/width="1024" height="1024"/, 'width="100%" height="100%"'), opaque: true },
  { file: 'splash-icon.png', body: `<svg viewBox="0 0 64 64" width="100%" height="100%">${inner(svg('tempo-mark-light.svg'))}</svg>` },
  { file: 'splash-icon-dark.png', body: `<svg viewBox="0 0 64 64" width="100%" height="100%">${inner(svg('tempo-mark-dark.svg'))}</svg>` },
  {
    file: 'android-icon-foreground.png',
    body: `<svg viewBox="0 0 64 64" width="100%" height="100%"><g transform="translate(12.8 12.8) scale(0.6)">${inner(svg('tempo-mark-dark.svg'))}</g></svg>`,
  },
  {
    file: 'android-icon-monochrome.png',
    body: `<svg viewBox="0 0 64 64" width="100%" height="100%"><g transform="translate(12.8 12.8) scale(0.6)">${monochrome(svg('tempo-mark-dark.svg'))}</g></svg>`,
  },
];

const work = mkdtempSync(join(tmpdir(), 'tempo-icons-'));
try {
  for (const job of jobs) {
    const page = join(work, `${job.file}.html`);
    writeFileSync(page, `<!doctype html><html><body style="margin:0;width:1024px;height:1024px;overflow:hidden;background:transparent">${job.body}</body></html>`);
    execFileSync(chrome, [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      `--user-data-dir=${join(work, 'profile')}`,
      ...(job.opaque ? [] : ['--default-background-color=00000000']),
      '--window-size=1024,1024',
      `--screenshot=${join(out, job.file)}`,
      `file://${page}`,
    ], { stdio: 'ignore' });
    console.log(`yazıldı: mobile/assets/${job.file}`);
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
