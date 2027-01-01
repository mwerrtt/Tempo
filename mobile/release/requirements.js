/**
 * Mağaza derlemesinin ön koşulları. `app.config.ts` üretim derlemesinde bunu
 * çağırır ve eksik varsa derlemeyi durdurur; `npm run release:check` aynı
 * listeyi derlemeden önce gösterir. Değerler depoya yazılmaz, ortamdan gelir.
 */
const PLACEHOLDER = /(example|ornek|örnek|test|invalid|localhost|todo|xxx)/i;
const LOCAL = /^(localhost|127\.|10\.|192\.168\.|\[::1\]|0\.0\.0\.0)|\.(local|test|localhost)$/i;

const https = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !LOCAL.test(url.hostname) && !PLACEHOLDER.test(url.hostname);
  } catch {
    return false;
  }
};
const isServerKey = (key) => {
  if (key.startsWith('sb_secret_')) return true;
  const part = key.split('.')[1];
  if (!part) return false;
  try {
    return ['service_role', 'supabase_admin'].includes(JSON.parse(Buffer.from(part, 'base64url').toString('utf8')).role);
  } catch {
    return false;
  }
};
const appId = (v) => /^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*){2,}$/i.test(v) && !v.startsWith('dev.local') && !PLACEHOLDER.test(v);

const RULES = [
  ['TEMPO_APP_ID', 'mağaza uygulama kimliği (ör. com.firma.tempo); yayından sonra değişmez', appId],
  ['EXPO_PUBLIC_SUPABASE_URL', 'barındırılan sunucunun HTTPS adresi', https],
  ['EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'publishable anahtar (secret/service_role olamaz)', (v) => v.length > 20 && !isServerKey(v)],
  ['EXPO_PUBLIC_PUBLISHER_NAME', 'veri sorumlusunun adı ya da ticari unvanı', (v) => v.length > 3 && !PLACEHOLDER.test(v)],
  ['EXPO_PUBLIC_PUBLISHER_ADDRESS', 'veri sorumlusunun açık adresi', (v) => v.length > 10 && !PLACEHOLDER.test(v)],
  ['EXPO_PUBLIC_SUPPORT_EMAIL', 'destek ve KVKK başvuru e-postası', (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) && !PLACEHOLDER.test(v)],
  ['EXPO_PUBLIC_DATA_LOCATION', 'sunucunun bulunduğu ülke ve şehir', (v) => v.length > 2],
  ['TEMPO_LEGAL_URL', 'gizlilik metni, koşullar ve hesap silme sayfasının herkese açık HTTPS adresi', https],
  ['TEMPO_LEGAL_REVIEWED_VERSION', 'hukukçunun onayladığı metin sürümü (YYYY-AA-GG)', (v) => /^\d{4}-\d{2}-\d{2}$/.test(v)],
];

/** Eksik ya da geçersiz ayarlar; boş liste = hazır. Değerin kendisi hiçbir zaman yazdırılmaz. */
function releaseProblems(env, legalVersion) {
  const problems = RULES.flatMap(([name, what, valid]) => {
    const value = (env[name] ?? '').trim();
    if (!value) return [`${name} eksik: ${what}`];
    return valid(value) ? [] : [`${name} geçersiz: ${what}`];
  });
  const reviewed = (env.TEMPO_LEGAL_REVIEWED_VERSION ?? '').trim();
  if (legalVersion && reviewed && reviewed !== legalVersion) problems.push(`TEMPO_LEGAL_REVIEWED_VERSION uygulamadaki metin sürümüyle (${legalVersion}) aynı değil: yeni metin yeniden incelenmeli`);
  return problems;
}

module.exports = { releaseProblems };
