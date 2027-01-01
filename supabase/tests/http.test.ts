/**
 * HTTP katmanı (AUDIT A7): gerçek GoTrue oturumu, PostgREST rol geçişi, hata
 * eşlemesi ve grup üyeleri arasında kişisel veri yalıtımı. Yalnızca
 * TEMPO_API_URL ve TEMPO_ANON_KEY verildiğinde (yerel Supabase,
 * `npm run test:db:http`) çalışır; aksi hâlde atlanır.
 * Kullanıcılar sentetiktir (synthetic-<uuid>@example.test) ve yalnızca yerel yığında oluşur.
 * Service role anahtarı kullanılmaz: her istek anon anahtarı + kullanıcı oturumuyla yapılır.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { expenseTx, type GroupExpense } from '../../packages/financial-engine/src';
import { groupExpensePayload, toRpc } from './harness';

const API = process.env.TEMPO_API_URL;
const ANON = process.env.TEMPO_ANON_KEY;
const MAIL = process.env.TEMPO_MAIL_URL;

interface Session {
  token: string;
  userId: string;
  email: string;
  password: string;
}

async function signUp(): Promise<Session> {
  const email = `synthetic-${crypto.randomUUID()}@example.test`;
  const password = `${crypto.randomUUID()}Aa1!`;
  const res = await fetch(`${API}/auth/v1/signup`, {
    method: 'POST',
    headers: { apikey: ANON!, 'content-type': 'application/json' },
    body: JSON.stringify({ email, password, data: { display_name: 'Kullanıcı' } }),
  });
  const body = (await res.json()) as { access_token?: string; user?: { id: string } };
  if (!res.ok || !body.access_token || !body.user) throw new Error(`signup failed: ${res.status} ${JSON.stringify(body)}`);
  return { token: body.access_token, userId: body.user.id, email, password };
}

async function signIn(email: string, password: string) {
  const res = await fetch(`${API}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: ANON!, 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  return { status: res.status, body: (await res.json()) as { access_token?: string; user?: { id: string }; error_code?: string } };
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

  it('parolayla giriş aynı kullanıcıyı döndürür; yanlış parola reddedilir', async () => {
    const ok = await signIn(a.email, a.password);
    expect(ok.status).toBe(200);
    expect(ok.body.user?.id).toBe(a.userId);
    const wrong = await signIn(a.email, `${a.password}x`);
    expect(wrong.status).toBe(400);
    expect(wrong.body.access_token).toBeUndefined();
  });

  it('imzası bozulmuş oturum anahtarı reddedilir (401)', async () => {
    const [header, payload] = a.token.split('.');
    const forged = `${header}.${payload}.${'A'.repeat(43)}`;
    const res = await rest('wallets?select=id', { token: forged });
    expect(res.status).toBe(401);
  });

  it('anon rolü RPC çağıramaz', async () => {
    const t = expenseTx({ id: crypto.randomUUID(), date: '2026-12-03', currency: 'TRY', amount: 1_000, walletId, categoryId: coffee });
    const [p, e] = toRpc(t);
    const res = await rest('rpc/post_transaction', { method: 'POST', body: { p_tx: p, p_entries: e } });
    expect(res.status).toBe(401);
    expect((res.body as { code?: string }).code).toBe('42501');
  });
});

describe.skipIf(!API || !ANON)('gerçek Supabase HTTP: grup üyeleri birbirinin kişisel verisini göremez', () => {
  let owner: Session;
  let member: Session;
  let outsider: Session;
  let groupId: string;
  let expenseId: string;

  const post = <T>(path: string, s: Session, body: unknown) => rest(path, { method: 'POST', token: s.token, body, prefer: 'return=representation' }) as Promise<{ status: number; body: T }>;

  beforeAll(async () => {
    [owner, member, outsider] = [await signUp(), await signUp(), await signUp()];

    // Sahibin kişisel verisi: cüzdan, gelir, hedef ve defter kaydı.
    const wallet = await post<{ id: string }[]>('wallets', owner, { user_id: owner.userId, name: 'Kişisel', kind: 'bank', currency: 'TRY' });
    expect(wallet.status).toBe(201);
    const ownWallet = wallet.body[0]!.id;
    expect((await post('income_sources', owner, { user_id: owner.userId, name: 'Maaş', amount: 5_000_000, currency: 'TRY' })).status).toBe(201);
    expect((await post('goals', owner, { user_id: owner.userId, name: 'Acil durum fonu', target_amount: 4_000_000, currency: 'TRY' })).status).toBe(201);
    const cats = await rest('categories?system_key=eq.coffee&select=id', { token: owner.token });
    const t = expenseTx({ id: crypto.randomUUID(), date: '2026-12-03', currency: 'TRY', amount: 12_000, walletId: ownWallet, categoryId: (cats.body as { id: string }[])[0]!.id });
    const [p, e] = toRpc(t);
    expect((await post('rpc/post_transaction', owner, { p_tx: p, p_entries: e })).status).toBe(200);

    // Grup: sahip kurar, davet eder; üye katılır.
    const created = await post<string>('rpc/create_group', owner, { p_name: 'Ev', p_currency: 'TRY', p_kind: 'home', p_display_name: 'A' });
    expect(created.status).toBe(200);
    groupId = created.body;
    const invite = await post<{ token: string }[]>('rpc/create_group_invite', owner, { p_group_id: groupId, p_ttl_hours: 1, p_max_uses: 1 });
    expect(invite.status).toBe(200);
    expect((await post('rpc/accept_group_invite', member, { p_token: invite.body[0]!.token, p_display_name: 'B' })).status).toBe(200);

    const roster = await rest(`group_members?group_id=eq.${groupId}&select=id&order=joined_at,id`, { token: owner.token });
    const ids = (roster.body as { id: string }[]).map((r) => r.id);
    expect(ids).toHaveLength(2);
    const expense: GroupExpense = {
      id: crypto.randomUUID(), total: 30_000, currency: 'TRY', payers: { [ids[0]!]: 30_000 }, split: { method: 'equal', members: ids },
    };
    const payload = groupExpensePayload(expense, groupId, 'TRY', ids, { description: 'Market', occurredOn: '2026-12-03' });
    const saved = await post<{ expense_id: string }[]>('rpc/save_group_expense', owner, { p_expense: payload.expense, p_payers: payload.payers, p_shares: payload.shares });
    expect(saved.status).toBe(200);
    expenseId = saved.body[0]!.expense_id;
  });

  it('üye, sahibin cüzdanını, gelirini, hedefini, defterini, profilini ve bütçe ayarını göremez', async () => {
    for (const table of ['wallets', 'income_sources', 'goals', 'transactions', 'transaction_entries', 'budget_settings']) {
      const res = await rest(`${table}?select=*`, { token: member.token });
      expect(res.status, table).toBe(200);
      expect((res.body as { user_id?: string }[]).filter((r) => r.user_id === owner.userId), table).toEqual([]);
    }
    const ownerEntries = await rest(`transaction_entries?select=id`, { token: member.token });
    expect(ownerEntries.body).toEqual([]);
    const profiles = (await rest('profiles?select=id', { token: member.token })).body as { id: string }[];
    expect(profiles).toEqual([{ id: member.userId }]);
  });

  it('üye ortak gideri ve grup bakiyesini görür; dışarıdaki kullanıcı hiçbirini göremez', async () => {
    const asMember = await rest(`group_expenses?id=eq.${expenseId}&select=id,total`, { token: member.token });
    expect(asMember.body).toEqual([{ id: expenseId, total: 30_000 }]);
    const balances = await post<{ balance: number }[]>('rpc/group_balances', member, { p_group_id: groupId });
    expect(balances.status).toBe(200);
    expect(balances.body.map((r) => Number(r.balance)).sort((x, y) => x - y)).toEqual([-15_000, 15_000]);

    for (const path of [`groups?id=eq.${groupId}&select=id`, `group_members?group_id=eq.${groupId}&select=id`, `group_expenses?group_id=eq.${groupId}&select=id`]) {
      expect((await rest(path, { token: outsider.token })).body, path).toEqual([]);
    }
    // group_balances SECURITY INVOKER: RLS dışarıdakine hiçbir satır göstermez (hata değil, boş sonuç).
    const outsiderBalances = await post<unknown[]>('rpc/group_balances', outsider, { p_group_id: groupId });
    expect(outsiderBalances.status).toBe(200);
    expect(outsiderBalances.body).toEqual([]);
  });

  it('davet tokeni okunamaz; kullanılmış ve iptal edilmiş davetler aynı hatayla reddedilir', async () => {
    const hash = await rest('group_invites?select=token_hash', { token: owner.token });
    expect(hash.status).toBe(403);
    expect((hash.body as { code?: string }).code).toBe('42501');

    const fresh = await post<{ invite_id: string; token: string }[]>('rpc/create_group_invite', owner, { p_group_id: groupId, p_ttl_hours: 1, p_max_uses: 1 });
    expect((await post('rpc/revoke_group_invite', owner, { p_invite_id: fresh.body[0]!.invite_id })).status).toBe(204);
    const revoked = await post<{ code?: string; message?: string }>('rpc/accept_group_invite', outsider, { p_token: fresh.body[0]!.token });
    expect(revoked.status).toBe(400);
    expect(revoked.body).toMatchObject({ code: '22023', message: 'invite is invalid or expired' });

    const notAdmin = await post<{ code?: string }>('rpc/create_group_invite', member, { p_group_id: groupId });
    expect(notAdmin.status).toBe(403);
    expect(notAdmin.body.code).toBe('42501');
  });
});

async function auth(path: string, body: unknown, token?: string, method = 'POST') {
  const headers: Record<string, string> = { apikey: ANON!, 'content-type': 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  const res = await fetch(`${API}/auth/v1/${path}`, { method, headers, body: JSON.stringify(body) });
  const text = await res.text();
  return { status: res.status, body: (text ? JSON.parse(text) : null) as Record<string, unknown> | null };
}

describe.skipIf(!API || !ANON)('gerçek Supabase HTTP: kayıt kuralları ve onboarding (Faz 2.1)', () => {
  it('8 karakterden kısa parola reddedilir', async () => {
    const res = await auth('signup', { email: `synthetic-${crypto.randomUUID()}@example.test`, password: 'Aa1!xyz' });
    expect(res.status).toBe(422);
    expect(res.body?.error_code).toBe('weak_password');
  });

  it('complete_onboarding RPC tercihleri ve dönemi kaydeder; anon çağıramaz', async () => {
    const s = await signUp();
    const rpc = await rest('rpc/complete_onboarding', {
      method: 'POST', token: s.token,
      body: { p_locale: 'tr-TR', p_region: 'TR', p_timezone: 'Europe/Istanbul', p_currency: 'TRY', p_payday: 22, p_payday_adjust: 'previous_business_day' },
    });
    expect(rpc.status).toBe(200);
    const profile = await rest('profiles?select=region,timezone,default_currency,onboarded_at', { token: s.token });
    const row = (profile.body as Record<string, unknown>[])[0]!;
    expect(row).toMatchObject({ region: 'TR', timezone: 'Europe/Istanbul', default_currency: 'TRY' });
    expect(row.onboarded_at).toBeTruthy();
    const budget = await rest('budget_settings?select=payday,payday_adjust', { token: s.token });
    expect(budget.body).toEqual([{ payday: 22, payday_adjust: 'previous_business_day' }]);

    const bad = await rest('rpc/complete_onboarding', {
      method: 'POST', token: s.token,
      body: { p_locale: 'tr-TR', p_region: 'TR', p_timezone: 'Mars/Olympus', p_currency: 'TRY', p_payday: 1, p_payday_adjust: 'none' },
    });
    expect(bad.status).toBe(400);
    const anon = await rest('rpc/complete_onboarding', {
      method: 'POST',
      body: { p_locale: 'tr-TR', p_region: 'TR', p_timezone: 'Europe/Istanbul', p_currency: 'TRY', p_payday: 1, p_payday_adjust: 'none' },
    });
    expect([401, 403]).toContain(anon.status);
  });
});

describe.skipIf(!API || !ANON || !MAIL)('gerçek Supabase HTTP: e-postadaki kodla parola kurtarma (ADR-036)', () => {
  interface Mail {
    Subject?: string;
    Text?: string;
    HTML?: string;
  }

  async function recoveryMail(email: string): Promise<{ code: string; mail: Mail }> {
    for (let attempt = 0; attempt < 20; attempt++) {
      const search = await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`);
      const found = (await search.json()) as { messages?: { ID: string }[] };
      const id = found.messages?.[0]?.ID;
      if (id) {
        const mail = (await (await fetch(`${MAIL}/api/v1/message/${id}`)).json()) as Mail;
        const code = /\b(\d{6})\b/.exec(`${mail.Text ?? ''} ${mail.HTML ?? ''}`)?.[1];
        if (code) return { code, mail };
      }
      await new Promise((r) => setTimeout(r, 250));
    }
    throw new Error('recovery email not received');
  }
  const recoveryCode = async (email: string) => (await recoveryMail(email)).code;

  it('kurtarma e-postası Tempo şablonuyla gelir: Türkçe konu, 6 haneli kod, bağlantıya gerek yok', async () => {
    const s = await signUp();
    expect((await auth('recover', { email: s.email })).status).toBe(200);
    const { code, mail } = await recoveryMail(s.email);
    expect(mail.Subject).toBe('Tempo parola sıfırlama kodu');
    expect(mail.HTML).toContain('Tempo parola sıfırlama');
    expect(mail.HTML).toContain(code);
    // Şablon yalnızca kodu taşır; uygulamanın açamayacağı bir doğrulama bağlantısı yok (ADR-036).
    expect(mail.HTML ?? '').not.toMatch(/href=/i);
  });

  it('yerel yığında e-posta doğrulaması kapalı: kayıt oturum döndürür ve adres doğrulanmış sayılır', async () => {
    const email = `synthetic-${crypto.randomUUID()}@example.test`;
    const res = await fetch(`${API}/auth/v1/signup`, {
      method: 'POST',
      headers: { apikey: ANON!, 'content-type': 'application/json' },
      body: JSON.stringify({ email, password: `${crypto.randomUUID()}Aa1!` }),
    });
    const body = (await res.json()) as { access_token?: string; user?: { email_confirmed_at?: string | null } };
    expect(res.status).toBe(200);
    expect(body.access_token).toBeTruthy();
    expect(body.user?.email_confirmed_at).toBeTruthy();
  });

  it('kod doğrulanınca yeni parola belirlenir; eski parola artık çalışmaz; yanlış kod reddedilir', async () => {
    const s = await signUp();
    expect((await auth('recover', { email: s.email })).status).toBe(200);
    const code = await recoveryCode(s.email);

    const wrong = await auth('verify', { type: 'recovery', email: s.email, token: code === '000000' ? '111111' : '000000' });
    expect(wrong.status).toBe(403);

    const verified = await auth('verify', { type: 'recovery', email: s.email, token: code });
    expect(verified.status).toBe(200);
    const token = verified.body?.access_token as string;
    const newPassword = `${crypto.randomUUID()}Bb2?`;
    expect((await auth('user', { password: newPassword }, token, 'PUT')).status).toBe(200);

    expect((await signIn(s.email, newPassword)).status).toBe(200);
    expect((await signIn(s.email, s.password)).status).toBe(400);
    // Kod tek kullanımlıktır.
    expect((await auth('verify', { type: 'recovery', email: s.email, token: code })).status).toBe(403);
  });
});
