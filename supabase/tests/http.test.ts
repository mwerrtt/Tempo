/**
 * HTTP katmanı (AUDIT A7): gerçek GoTrue oturumu, PostgREST rol geçişi ve hata
 * eşlemesi. Yalnızca TEMPO_API_URL ve TEMPO_ANON_KEY verildiğinde (yerel
 * Supabase, `supabase status`) çalışır; aksi hâlde atlanır.
 * Kullanıcılar sentetiktir (synthetic-<uuid>@example.test) ve yalnızca yerel yığında oluşur.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { expenseTx } from '../../packages/financial-engine/src';
import { toRpc } from './harness';

const API = process.env.TEMPO_API_URL;
const ANON = process.env.TEMPO_ANON_KEY;

interface Session {
  token: string;
  userId: string;
}

async function signUp(): Promise<Session> {
  const res = await fetch(`${API}/auth/v1/signup`, {
    method: 'POST',
    headers: { apikey: ANON!, 'content-type': 'application/json' },
    body: JSON.stringify({
      email: `synthetic-${crypto.randomUUID()}@example.test`,
      password: `${crypto.randomUUID()}Aa1!`,
      data: { display_name: 'Kullanıcı' },
    }),
  });
  const body = (await res.json()) as { access_token?: string; user?: { id: string } };
  if (!res.ok || !body.access_token || !body.user) throw new Error(`signup failed: ${res.status} ${JSON.stringify(body)}`);
  return { token: body.access_token, userId: body.user.id };
}

async function rest(path: string, init: { method?: string; token?: string; body?: unknown; prefer?: string } = {}) {
  const headers: Record<string, string> = { apikey: ANON!, 'content-type': 'application/json' };
  if (init.token) headers.authorization = `Bearer ${init.token}`;
  if (init.prefer) headers.prefer = init.prefer;
  const res = await fetch(`${API}/rest/v1/${path}`, {
    method: init.method ?? 'GET',
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? (JSON.parse(text) as unknown) : null };
}

describe.skipIf(!API || !ANON)('gerçek Supabase HTTP: oturum, RLS ve hata eşlemesi', () => {
  let a: Session;
  let b: Session;
  let walletId: string;
  let coffee: string;

  beforeAll(async () => {
    a = await signUp();
    b = await signUp();
    const created = await rest('wallets', {
      method: 'POST', token: a.token, prefer: 'return=representation',
      body: { user_id: a.userId, name: 'HTTP', kind: 'bank', currency: 'TRY' },
    });
    expect(created.status).toBe(201);
    walletId = (created.body as { id: string }[])[0]!.id;
    const cats = await rest('categories?system_key=eq.coffee&select=id', { token: a.token });
    coffee = (cats.body as { id: string }[])[0]!.id;
  });

  it('kayıt tetikleyicisi profil ve varsayılan kategorileri oluşturur', async () => {
    const profile = await rest('profiles?select=default_currency,locale', { token: a.token });
    expect(profile.body).toEqual([{ default_currency: 'TRY', locale: 'tr-TR' }]);
  });

  it('anon rolü kişisel tabloları okuyamaz (42501)', async () => {
    const res = await rest('wallets?select=id');
    expect(res.status).toBe(401);
    expect((res.body as { code?: string }).code).toBe('42501');
  });

  it('başka kullanıcının cüzdanı görünmez ve değiştirilemez', async () => {
    expect((await rest(`wallets?id=eq.${walletId}&select=id`, { token: b.token })).body).toEqual([]);
    const patch = await rest(`wallets?id=eq.${walletId}`, { method: 'PATCH', token: b.token, body: { name: 'x' }, prefer: 'return=representation' });
    expect(patch.body).toEqual([]);
  });

  it('defter tablosuna doğrudan yazılamaz; yalnızca RPC', async () => {
    const res = await rest('transactions', {
      method: 'POST', token: a.token, body: { id: crypto.randomUUID(), user_id: a.userId, kind: 'expense', occurred_on: '2026-12-03' },
    });
    expect([401, 403]).toContain(res.status);
    expect((res.body as { code?: string }).code).toBe('42501');
  });

  it('RPC idempotent; aynı anahtarla farklı içerik HTTP 409 (PT409) döner', async () => {
    const key = `http:${crypto.randomUUID()}`;
    const t = expenseTx({ id: crypto.randomUUID(), date: '2026-12-03', currency: 'TRY', amount: 9_500, walletId, categoryId: coffee, idempotencyKey: key });
    const [p, e] = toRpc(t);
    const first = await rest('rpc/post_transaction', { method: 'POST', token: a.token, body: { p_tx: p, p_entries: e } });
    expect(first.status).toBe(200);
    expect(first.body).toEqual([{ transaction_id: t.id, duplicate: false }]);
    const again = await rest('rpc/post_transaction', { method: 'POST', token: a.token, body: { p_tx: { ...p, id: crypto.randomUUID() }, p_entries: e } });
    expect(again.body).toEqual([{ transaction_id: t.id, duplicate: true }]);
    const [p2, e2] = toRpc({ ...t, id: crypto.randomUUID(), entries: t.entries.map((x) => ({ ...x, amount: x.amount * 2 })) });
    const conflict = await rest('rpc/post_transaction', { method: 'POST', token: a.token, body: { p_tx: p2, p_entries: e2 } });
    expect(conflict.status).toBe(409);
    expect((conflict.body as { code?: string }).code).toBe('PT409');
  });

  it('başka kullanıcının cüzdanına RPC ile işlem yazılamaz', async () => {
    const t = expenseTx({ id: crypto.randomUUID(), date: '2026-12-03', currency: 'TRY', amount: 1_000, walletId, categoryId: coffee });
    const [p, e] = toRpc(t);
    const res = await rest('rpc/post_transaction', { method: 'POST', token: b.token, body: { p_tx: p, p_entries: e } });
    expect(res.status).toBeGreaterThanOrEqual(400);
  });
});
