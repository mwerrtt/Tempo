#!/usr/bin/env node
/**
 * Gelgit önizlemesinin ekran görüntülerini headless Chrome ile alır.
 * Kendi statik sunucusunu 127.0.0.1 üzerinde açar; dışarıya istek yalnızca
 * önizlemenin yüklediği Google Fonts dosyalarıdır (kullanıcı verisi yok).
 *
 * Kullanım: node design/tools/capture-screens.mjs [--out design/preview/screenshots]
 * Chrome yolu: CHROME ortam değişkeni ya da macOS varsayılanı.
 */
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createReadStream, existsSync, mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../preview/', import.meta.url));
const outArg = process.argv.indexOf('--out');
const out = outArg > 0 ? process.argv[outArg + 1] : join(root, 'screenshots');
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
if (!existsSync(chrome)) {
  console.error(`Chrome bulunamadı: ${chrome} (CHROME ortam değişkeniyle verin)`);
  process.exit(1);
}

const screens = ['today', 'balance', 'calendar', 'quickadd', 'month', 'categories', 'group', 'goals', 'wallets', 'debts', 'onboarding', 'settings'];
const variants = [
  ...screens.flatMap((s) => ['light', 'dark'].map((theme) => ({ name: `${s}-${theme}`, query: `screen=${s}&theme=${theme}`, w: 390, h: 844 }))),
  // Dayanıklılık örnekleri: pseudo-loc + %130 yazı, RTL, 320pt + uzun tutar.
  { name: 'stress-today-pseudo-ts130-light', query: 'screen=today&theme=light&lang=pseudo&ts=1.3', w: 390, h: 844 },
  { name: 'stress-calendar-rtl-dark', query: 'screen=calendar&theme=dark&dir=rtl', w: 390, h: 844 },
  { name: 'stress-today-320-long-amounts-dark', query: 'screen=today&theme=dark&w=320&stress=1', w: 320, h: 693 },
];

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  const file = join(root, path.endsWith('/') ? `${path}index.html` : path);
  if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
  createReadStream(file).pipe(res);
});

const run = promisify(execFile);

// Chrome eşzamansız çalıştırılır: execFileSync olay döngüsünü kilitler ve aynı
// süreçteki sunucu Chrome'a yanıt veremez.
server.listen(0, '127.0.0.1', async () => {
  const { port } = server.address();
  mkdirSync(out, { recursive: true });
  // Ayrı, geçici bir Chrome profili: açık bir Chrome oturumu varsa headless süreç
  // onun profiline bağlanıp asılı kalmasın.
  const profile = mkdtempSync(join(tmpdir(), 'tempo-capture-'));
  try {
    for (const v of variants) {
      const file = join(out, `${v.name}.png`);
      await run(chrome, [
        '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
        `--user-data-dir=${profile}`,
        '--force-device-scale-factor=1', `--window-size=${v.w},${v.h}`, '--virtual-time-budget=4000',
        `--screenshot=${file}`, `http://127.0.0.1:${port}/?shot=1&${v.query}`,
      ], { timeout: 60_000 });
      console.log(`✓ ${v.name}.png`);
    }
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  } finally {
    server.close();
    rmSync(profile, { recursive: true, force: true });
  }
});
