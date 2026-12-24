#!/usr/bin/env node
/**
 * DB testlerini gerçek bir Postgres sunucusunda çalıştırır (AUDIT A4/A7).
 * Docker ile geçici bir postgres:16-alpine kapsayıcısı açar (yalnızca
 * 127.0.0.1, veri tmpfs'te), şemayı global-setup.ts ile kurar, testleri
 * çalıştırır ve kapsayıcıyı her durumda kaldırır. Bulut yok, gerçek veri yok.
 *
 * Kullanım: npm run test:db:pg   (POSTGRES_IMAGE ile imaj değiştirilebilir)
 */
import { execFileSync, spawnSync } from 'node:child_process';

const image = process.env.POSTGRES_IMAGE ?? 'postgres:16-alpine';
const name = `tempo-pg-test-${process.pid}`;
const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8' }).trim();

try {
  docker('info', '--format', '{{.ServerVersion}}');
} catch {
  console.error('Docker çalışmıyor: Docker Desktop açılmalı.');
  process.exit(1);
}

docker('run', '-d', '--rm', '--name', name, '-e', 'POSTGRES_PASSWORD=postgres', '-p', '127.0.0.1::5432',
  '--tmpfs', '/var/lib/postgresql/data', image);
let status = 1;
try {
  const port = docker('port', name, '5432/tcp').split('\n')[0].split(':').pop();
  // İmajın ilk kurulumu yalnızca Unix soketinde dinleyen geçici bir sunucu açıp kapatır;
  // soket üzerinden sorulan pg_isready ona "hazır" der ve ardından gelen psql yeniden
  // başlatma arasına düşer (makine yükteyken görüldü). Hazırlığı TCP üzerinden, yani
  // yalnızca asıl sunucu için soruyoruz ve sorguyu da aynı yoldan yapıyoruz.
  const tcp = ['-h', '127.0.0.1', '-U', 'postgres'];
  let ready = false;
  for (let i = 0; i < 120 && !ready; i++) {
    ready = spawnSync('docker', ['exec', name, 'pg_isready', ...tcp, '-q']).status === 0;
    if (!ready) await new Promise((r) => setTimeout(r, 500));
  }
  if (!ready) throw new Error('Postgres 60 sn içinde hazır olmadı');
  console.log(`Postgres hazır: ${docker('exec', name, 'psql', ...tcp, '-tAc', 'show server_version')} (127.0.0.1:${port})`);
  const run = spawnSync('npx', ['vitest', 'run', '--config', 'supabase/vitest.config.mts', ...process.argv.slice(2)], {
    stdio: 'inherit',
    env: {
      ...process.env,
      TEMPO_DB_URL: `postgresql://postgres:postgres@127.0.0.1:${port}/postgres`,
      TEMPO_DB_BOOTSTRAP: 'plain',
    },
  });
  status = run.status ?? 1;
} catch (err) {
  console.error(err.message);
} finally {
  spawnSync('docker', ['stop', name], { stdio: 'ignore' });
}
process.exit(status);
