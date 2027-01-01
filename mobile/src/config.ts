/**
 * Supabase istemci yapılandırması. Değerler derleme anında `EXPO_PUBLIC_*`
 * ortam değişkenlerinden gömülür (Expo yalnızca statik `process.env.X`
 * erişimini değiştirir). Bu değerler uygulama paketinde herkese açıktır:
 * yalnızca URL ve publishable (anon) anahtar buraya girer. Service role ya da
 * secret anahtar tespit edilirse istemci hiç kurulmaz (CLAUDE.md güvenlik kuralı).
 */
export interface SupabaseConfig {
  url: string;
  publishableKey: string;
  /** Yerel geliştirme sunucusu mu (127.0.0.1, localhost, 10.0.2.2)? */
  isLocal: boolean;
}

export type ConfigResult =
  | { ok: true; config: SupabaseConfig }
  | { ok: false; reason: 'missing' | 'secret' | 'invalid' };

const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '10.0.2.2', '[::1]']);

function decodeBase64Url(segment: string): string | null {
  try {
    const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
    return globalThis.atob(base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '='));
  } catch {
    return null;
  }
}

/** Anahtar sunucu tarafı yetkisi taşıyorsa `true`: yeni biçim `sb_secret_…` ya da `role: service_role` JWT. */
export function isSecretKey(key: string): boolean {
  if (key.startsWith('sb_secret_')) return true;
  const parts = key.split('.');
  if (parts.length !== 3 || !parts[1]) return false;
  const payload = decodeBase64Url(parts[1]);
  if (!payload) return false;
  try {
    const claims = JSON.parse(payload) as { role?: unknown };
    return claims.role === 'service_role' || claims.role === 'supabase_admin';
  } catch {
    return false;
  }
}

export function parseSupabaseConfig(url: string | undefined, key: string | undefined): ConfigResult {
  const rawUrl = url?.trim() ?? '';
  const rawKey = key?.trim() ?? '';
  if (!rawUrl || !rawKey) return { ok: false, reason: 'missing' };
  if (isSecretKey(rawKey)) return { ok: false, reason: 'secret' };

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, reason: 'invalid' };
  }
  const isLocal = LOCAL_HOSTS.has(parsed.hostname) || LOCAL_HOSTS.has(`[${parsed.hostname}]`);
  // Uzak sunucu yalnızca HTTPS; düz HTTP yalnızca bu makinedeki yerel yığın için.
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLocal)) {
    return { ok: false, reason: 'invalid' };
  }
  return { ok: true, config: { url: rawUrl.replace(/\/+$/, ''), publishableKey: rawKey, isLocal } };
}

export const supabaseConfig: ConfigResult = parseSupabaseConfig(
  process.env.EXPO_PUBLIC_SUPABASE_URL,
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
);
