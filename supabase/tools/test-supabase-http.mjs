#!/usr/bin/env node
/**
 * DB ve HTTP testlerini yerel Supabase yığınına karşı çalıştırır (AUDIT A7).
 *
 * 1. Yalnızca gerekli servisleri başlatır: Postgres, GoTrue (auth), PostgREST, Kong.
 *    Başlatma süre sınırlıdır; sınır aşılırsa süreç durdurulur ve teşhis yazılır
 *    (2026-12-04'te görülen takılma: PROJECT_STATUS.md "Supabase yerel yığını").
 * 2. Bekleyen migration'ları veriyi silmeden uygular (`supabase migration up`).
 *    `supabase db reset` çalıştırılmaz.
 * 3. `supabase status` değerlerini yalnızca alt sürecin ortamına verir; anahtarlar
 *    ekrana ya da dosyaya yazılmaz. Service role anahtarı testlere verilmez.
 * 4. Yığını bu betik başlattıysa sonda durdurur (veri hacmi korunur). Zaten
 *    çalışıyorsa dokunmaz.
 *
 * Kullanım: npm run test:db:http [-- vitest argümanları]
 * Ortam: SUPABASE_START_TIMEOUT_MS (varsayılan 900000 = 15 dk; ilk imaj çekimi sürebilir)
 */
import { spawn, spawnSync } from 'node:child_process';

const EXCLUDE = 'realtime,storage-api,imgproxy,postgres-meta,studio,edge-runtime,logflare,vector,supavisor';
const startTimeout = Number(process.env.SUPABASE_START_TIMEOUT_MS ?? 900_000);

const run = (cmd, args, opts = {}) => spawnSync(cmd, args, { encoding: 'utf8', ...opts });

function status() {
  const r = run('supabase', ['status', '-o', 'json']);
  if (r.status !== 0) return null;
  try {
    const s = JSON.parse(r.stdout);
    return s.DB_URL && s.API_URL && s.ANON_KEY ? s : null;
  } catch {
    return null;
  }
}

function startStack() {
  return new Promise((resolve) => {
    const child = spawn('supabase', ['start', '-x', EXCLUDE], { stdio: ['ignore', 'ignore', 'inherit'] });
    const timer = setTimeout(() => {
      console.error(`\nsupabase start ${Math.round(startTimeout / 1000)} sn içinde bitmedi; durduruluyor.`);
      child.kill('SIGTERM');
      setTimeout(() => child.kill('SIGKILL'), 5_000).unref();
    }, startTimeout);
    child.on('exit', (code, signal) => {
      clearTimeout(timer);
      resolve(signal ? 1 : (code ?? 1));
    });
  });
}

if (run('docker', ['info', '--format', '{{.ServerVersion}}']).status !== 0) {
  console.error('Docker çalışmıyor: Docker Desktop açılmalı.');
  process.exit(1);
}

let startedHere = false;
let env = status();
if (!env) {
  console.log('Yerel Supabase başlatılıyor (Postgres, GoTrue, PostgREST, Kong, Mailpit)…');
  // Docker yeniden açılınca yığının yalnızca bir kısmı kendiliğinden kalkabilir (Kong eksik) ve
  // `start` bunu çalışıyor sayar. Kalan kapsayıcılar durdurulur; veri hacmi korunur.
  run('supabase', ['stop']);
  const code = await startStack();
  env = status();
  if (code !== 0 || !env) {
    console.error(
      'Yerel Supabase başlamadı. Teşhis: `supabase start --log-level trace` çıktısında imaj çekme satırları ' +
        'görünmüyorsa CLI çekmeye geçmeden bekliyordur; Docker Desktop günlüğünde ' +
        '(~/Library/Containers/com.docker.docker/Data/log/host/httpproxy.log) public.ecr.aws isteği olup olmadığına bakın.',
    );
    process.exit(1);
  }
  startedHere = true;
  // GoTrue e-posta şablonlarını açılışta Kong'dan okur; Kong geç kalkarsa İngilizce varsayılana düşer.
  // Kong hazır olduktan sonra yeniden başlatılınca Tempo şablonları yüklenir.
  run('docker', ['restart', 'supabase_auth_Tempo']);
  for (let i = 0; i < 60; i++) {
    if ((await fetch(`${env.API_URL}/auth/v1/health`, { headers: { apikey: env.ANON_KEY } }).catch(() => null))?.ok) break;
    await new Promise((r) => setTimeout(r, 500));
  }
}

let exitCode = 1;
try {
  const up = run('supabase', ['migration', 'up'], { stdio: ['ignore', 'inherit', 'inherit'] });
  if (up.status !== 0) throw new Error('supabase migration up başarısız');
  const vitest = spawnSync('npx', ['vitest', 'run', '--config', 'supabase/vitest.config.mts', ...process.argv.slice(2)], {
    stdio: 'inherit',
    env: {
      ...process.env,
      TEMPO_DB_URL: env.DB_URL,
      TEMPO_API_URL: env.API_URL,
      TEMPO_ANON_KEY: env.ANON_KEY,
      // Parola kurtarma testi kodu yerel e-posta sunucusundan (Mailpit) okur; yoksa o test atlanır.
      TEMPO_MAIL_URL: env.MAILPIT_URL ?? env.INBUCKET_URL ?? '',
    },
  });
  exitCode = vitest.status ?? 1;
} catch (err) {
  console.error(err.message);
} finally {
  if (startedHere) run('supabase', ['stop'], { stdio: 'ignore' });
}
process.exit(exitCode);
