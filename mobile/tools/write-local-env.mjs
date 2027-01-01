#!/usr/bin/env node
/**
 * Yerel Supabase yığınının API adresini ve publishable (anon) anahtarını
 * `mobile/.env.local` dosyasına yazar. Service role / secret anahtar bu
 * dosyaya ASLA yazılmaz; çıktıda böyle bir anahtar görülürse betik durur.
 * Dosya .gitignore kapsamındadır (`.env*.local`).
 *
 *   npm run env:local -w @tempo/mobile
 *
 * Önce yığın açık olmalı: `npx supabase start` (ya da `npm run test:db:http`).
 */
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '..', '..');
const target = join(here, '..', '.env.local');

let status;
try {
  const out = execFileSync('npx', ['supabase', 'status', '-o', 'json'], { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  status = JSON.parse(out.slice(out.indexOf('{')));
} catch (error) {
  console.error('Supabase yığını okunamadı. Önce `npx supabase start` çalıştırın.');
  console.error(String(error?.stderr ?? error?.message ?? error).trim());
  process.exit(1);
}

const url = status.API_URL;
const key = status.PUBLISHABLE_KEY ?? status.ANON_KEY;
if (!url || !key) {
  console.error('supabase status çıktısında API_URL ya da PUBLISHABLE_KEY/ANON_KEY yok.');
  process.exit(1);
}

const isSecret = (k) => {
  if (k.startsWith('sb_secret_')) return true;
  const part = k.split('.')[1];
  if (!part) return false;
  try {
    const role = JSON.parse(Buffer.from(part, 'base64url').toString('utf8')).role;
    return role === 'service_role' || role === 'supabase_admin';
  } catch {
    return false;
  }
};
if (isSecret(key)) {
  console.error('Güvenlik: seçilen anahtar sunucu yetkili (secret/service_role). Yazılmadı.');
  process.exit(1);
}

writeFileSync(
  target,
  [
    '# npm run env:local ile üretildi; commit edilmez. Yalnızca yerel geliştirme.',
    `EXPO_PUBLIC_SUPABASE_URL=${url}`,
    `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${key}`,
    '',
  ].join('\n'),
  { mode: 0o600 },
);
console.log(`Yazıldı: mobile/.env.local (${url}, publishable anahtar). Değişiklik için uygulamayı yeniden derleyin.`);
