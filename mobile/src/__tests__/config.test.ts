import { isSecretKey, parseSupabaseConfig } from '../config';

const jwt = (payload: object) =>
  ['eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9', Buffer.from(JSON.stringify(payload)).toString('base64url'), 'imza'].join('.');

describe('Supabase yapılandırması', () => {
  it('eksik değerde istemci kurulmaz', () => {
    expect(parseSupabaseConfig(undefined, undefined)).toEqual({ ok: false, reason: 'missing' });
    expect(parseSupabaseConfig('http://127.0.0.1:54321', '  ')).toEqual({ ok: false, reason: 'missing' });
  });

  it('service role ve secret anahtarlar reddedilir (mobil pakete asla girmez)', () => {
    expect(isSecretKey('sb_secret_abc123')).toBe(true);
    expect(isSecretKey(jwt({ role: 'service_role', iss: 'supabase-demo' }))).toBe(true);
    expect(isSecretKey(jwt({ role: 'anon', iss: 'supabase-demo' }))).toBe(false);
    expect(isSecretKey('sb_publishable_abc123')).toBe(false);
    expect(isSecretKey('a.b.c')).toBe(false);
    expect(parseSupabaseConfig('http://127.0.0.1:54321', 'sb_secret_x')).toEqual({ ok: false, reason: 'secret' });
    expect(parseSupabaseConfig('https://x.supabase.co', jwt({ role: 'service_role' }))).toEqual({ ok: false, reason: 'secret' });
  });

  it('düz HTTP yalnızca yerel sunucu için; uzak sunucu HTTPS olmalı', () => {
    expect(parseSupabaseConfig('http://example.com', 'sb_publishable_x')).toEqual({ ok: false, reason: 'invalid' });
    expect(parseSupabaseConfig('ftp://127.0.0.1', 'sb_publishable_x')).toEqual({ ok: false, reason: 'invalid' });
    expect(parseSupabaseConfig('bozuk adres', 'sb_publishable_x')).toEqual({ ok: false, reason: 'invalid' });

    expect(parseSupabaseConfig('http://127.0.0.1:54321/', 'sb_publishable_x')).toEqual({
      ok: true,
      config: { url: 'http://127.0.0.1:54321', publishableKey: 'sb_publishable_x', isLocal: true },
    });
    expect(parseSupabaseConfig('https://abc.supabase.co', jwt({ role: 'anon' }))).toMatchObject({
      ok: true,
      config: { url: 'https://abc.supabase.co', isLocal: false },
    });
  });
});
