import type { SupabaseClient } from '@supabase/supabase-js';
import type { CurrencyCode, GroupExpense, GroupSettlement, LocalDate, Minor, SplitSpec } from '@tempo/financial-engine';

import { fromWire, toWire } from './money';

/**
 * Ortak harcama grupları. Okumalar RLS altında yalnızca üyesi olunan grupları
 * döndürür; başka üyelerin kişisel geliri, bakiyesi ve özel gideri bu tablolarda
 * hiç yoktur. Payları sunucu hesaplar; motor aynı kuralı ekranda önizler.
 */
type Row = Record<string, unknown>;
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null);

export const GROUP_KINDS = ['trip', 'home', 'couple', 'family', 'dining', 'purchase', 'event', 'business', 'other'] as const;
export type GroupKind = (typeof GROUP_KINDS)[number];

export interface GroupMember {
  id: string;
  userId: string | null;
  name: string;
  role: 'owner' | 'admin' | 'member';
  leftAt: string | null;
}

export interface GroupSummary {
  id: string;
  name: string;
  kind: GroupKind;
  currency: CurrencyCode;
  budget: Minor | null;
  archivedAt: string | null;
  members: GroupMember[];
  /** Kendi net durumum: artı alacak, eksi borç. */
  myBalance: Minor;
  myMemberId: string | null;
}

export interface GroupExpenseRow {
  id: string;
  description: string;
  occurredOn: LocalDate;
  total: Minor;
  currency: CurrencyCode;
  rateToGroup: string | null;
  totalGroup: Minor;
  splitMethod: SplitSpec['method'];
  version: number;
  payers: { memberId: string; amount: Minor; amountGroup: Minor }[];
  shares: { memberId: string; weight: number | null; amount: Minor; amountGroup: Minor }[];
}

export interface SettlementRow {
  id: string;
  from: string;
  to: string;
  amount: Minor;
  occurredOn: LocalDate;
  status: 'pending' | 'confirmed' | 'rejected';
  note: string | null;
  createdBy: string | null;
}

export interface Booking {
  transactionId: string;
  expenseId: string | null;
  settlementId: string | null;
  share: Minor;
  paid: Minor;
}

export interface GroupDetail extends GroupSummary {
  expenses: GroupExpenseRow[];
  settlements: SettlementRow[];
  balances: Map<string, Minor>;
  bookings: Booking[];
}

const GROUP_COLUMNS = 'id, name, kind, currency, budget_amount, archived_at';
const MEMBER_COLUMNS = 'id, group_id, user_id, display_name, role, left_at';

const parseMember = (r: Row): GroupMember => ({
  id: String(r.id),
  userId: str(r.user_id),
  name: String(r.display_name),
  role: r.role as GroupMember['role'],
  leftAt: str(r.left_at),
});

async function balancesOf(client: SupabaseClient, groupId: string): Promise<Map<string, Minor>> {
  const { data, error } = await client.rpc('group_balances', { p_group_id: groupId });
  if (error) throw error;
  return new Map((data as Row[]).map((r) => [String(r.member_id), fromWire(r.balance)]));
}

function summary(g: Row, members: GroupMember[], balances: Map<string, Minor>, userId: string): GroupSummary {
  const me = members.find((m) => m.userId === userId && m.leftAt === null) ?? null;
  return {
    id: String(g.id),
    name: String(g.name),
    kind: g.kind as GroupKind,
    currency: String(g.currency).trim(),
    budget: g.budget_amount === null || g.budget_amount === undefined ? null : fromWire(g.budget_amount),
    archivedAt: str(g.archived_at),
    members,
    myMemberId: me?.id ?? null,
    myBalance: me ? (balances.get(me.id) ?? 0) : 0,
  };
}

export async function fetchGroups(client: SupabaseClient, userId: string): Promise<GroupSummary[]> {
  const [groups, members] = await Promise.all([
    client.from('groups').select(GROUP_COLUMNS).order('created_at'),
    client.from('group_members').select(MEMBER_COLUMNS).order('joined_at').order('id'),
  ]);
  if (groups.error) throw groups.error;
  if (members.error) throw members.error;
  return Promise.all(
    (groups.data as Row[]).map(async (g) =>
      summary(g, (members.data as Row[]).filter((m) => m.group_id === g.id).map(parseMember), await balancesOf(client, String(g.id)), userId),
    ),
  );
}

export async function fetchGroup(client: SupabaseClient, userId: string, id: string): Promise<GroupDetail | null> {
  const [group, members, expenses, settlements, bookings, balances] = await Promise.all([
    client.from('groups').select(GROUP_COLUMNS).eq('id', id).maybeSingle(),
    client.from('group_members').select(MEMBER_COLUMNS).eq('group_id', id).order('joined_at').order('id'),
    client
      .from('group_expenses')
      .select(
        'id, description, occurred_on, total, currency, rate_to_group, total_group, split_method, version, group_expense_payers(member_id, amount, amount_group), group_expense_shares(member_id, weight, amount, amount_group)',
      )
      .eq('group_id', id)
      .is('deleted_at', null)
      .order('occurred_on', { ascending: false })
      .order('created_at', { ascending: false }),
    client
      .from('group_settlements')
      .select('id, from_member, to_member, amount, occurred_on, status, note, created_by')
      .eq('group_id', id)
      .order('occurred_on', { ascending: false })
      .order('created_at', { ascending: false }),
    client.rpc('my_group_bookings', { p_group_id: id }),
    balancesOf(client, id),
  ]);
  for (const r of [group, members, expenses, settlements, bookings]) if (r.error) throw r.error;
  if (!group.data) return null;
  return {
    ...summary(group.data as Row, (members.data as Row[]).map(parseMember), balances, userId),
    balances,
    expenses: (expenses.data as Row[]).map((e) => ({
      id: String(e.id),
      description: String(e.description),
      occurredOn: String(e.occurred_on),
      total: fromWire(e.total),
      currency: String(e.currency).trim(),
      rateToGroup: e.rate_to_group === null || e.rate_to_group === undefined ? null : String(e.rate_to_group),
      totalGroup: fromWire(e.total_group),
      splitMethod: e.split_method as SplitSpec['method'],
      version: Number(e.version),
      payers: ((e.group_expense_payers as Row[] | null) ?? []).map((p) => ({ memberId: String(p.member_id), amount: fromWire(p.amount), amountGroup: fromWire(p.amount_group) })),
      shares: ((e.group_expense_shares as Row[] | null) ?? []).map((s) => ({
        memberId: String(s.member_id),
        weight: s.weight === null || s.weight === undefined ? null : Number(s.weight),
        amount: fromWire(s.amount),
        amountGroup: fromWire(s.amount_group),
      })),
    })),
    settlements: (settlements.data as Row[]).map((s) => ({
      id: String(s.id),
      from: String(s.from_member),
      to: String(s.to_member),
      amount: fromWire(s.amount),
      occurredOn: String(s.occurred_on),
      status: s.status as SettlementRow['status'],
      note: str(s.note),
      createdBy: str(s.created_by),
    })),
    bookings: (bookings.data as Row[]).map((b) => ({
      transactionId: String(b.transaction_id),
      expenseId: str(b.expense_id),
      settlementId: str(b.settlement_id),
      share: fromWire(b.share),
      paid: fromWire(b.paid),
    })),
  };
}

export const activeMembers = (g: GroupSummary) => g.members.filter((m) => m.leftAt === null);
export const memberName = (g: GroupSummary, id: string) => g.members.find((m) => m.id === id)?.name ?? '—';

export function settlementsForEngine(g: GroupDetail): GroupSettlement[] {
  return g.settlements.map((s) => ({ id: s.id, from: s.from, to: s.to, amount: s.amount, currency: g.currency, status: s.status }));
}

// --- Yazma -------------------------------------------------------------------

export async function createGroup(client: SupabaseClient, name: string, currency: CurrencyCode, kind: GroupKind, displayName: string): Promise<string> {
  const { data, error } = await client.rpc('create_group', { p_name: name.trim(), p_currency: currency, p_kind: kind, p_display_name: displayName });
  if (error) throw error;
  return String(data);
}

export async function updateGroup(client: SupabaseClient, id: string, patch: { name?: string; budget?: Minor | null; archived?: boolean }): Promise<void> {
  const values: Row = {};
  if (patch.name !== undefined) values.name = patch.name.trim();
  if (patch.budget !== undefined) values.budget_amount = patch.budget === null ? null : toWire(patch.budget);
  if (patch.archived !== undefined) values.archived_at = patch.archived ? new Date().toISOString() : null;
  const { error } = await client.from('groups').update(values).eq('id', id);
  if (error) throw error;
}

export async function addPlaceholder(client: SupabaseClient, groupId: string, name: string): Promise<void> {
  const { error } = await client.from('group_members').insert({ group_id: groupId, display_name: name.trim() });
  if (error) throw error;
}

export async function renameMember(client: SupabaseClient, memberId: string, name: string): Promise<void> {
  const { error } = await client.from('group_members').update({ display_name: name.trim() }).eq('id', memberId);
  if (error) throw error;
}

const call = async (client: SupabaseClient, name: string, args: Row): Promise<unknown> => {
  const { data, error } = await client.rpc(name, args);
  if (error) throw error;
  return data;
};
export const removeMember = (c: SupabaseClient, memberId: string) => call(c, 'remove_group_member', { p_member_id: memberId });
export const transferOwnership = (c: SupabaseClient, memberId: string) => call(c, 'transfer_group_ownership', { p_member_id: memberId });
export const leaveGroup = (c: SupabaseClient, groupId: string) => call(c, 'leave_group', { p_group_id: groupId });

export interface Invite {
  id: string;
  /** Yalnızca oluşturulduğu anda görülür; sunucuda özeti saklanır. */
  token: string;
  expiresAt: string;
}

export const INVITE_TTL_HOURS = 72;
export const INVITE_MAX_USES = 10;

export async function createInvite(client: SupabaseClient, groupId: string): Promise<Invite> {
  const data = (await call(client, 'create_group_invite', { p_group_id: groupId, p_ttl_hours: INVITE_TTL_HOURS, p_max_uses: INVITE_MAX_USES })) as Row[];
  const row = data[0]!;
  return { id: String(row.invite_id), token: String(row.token), expiresAt: String(row.expires_at) };
}

export interface InviteRow {
  id: string;
  expiresAt: string;
  useCount: number;
  maxUses: number;
}

/** Geçerli davetler (yalnızca yöneticiler görür). */
export async function fetchInvites(client: SupabaseClient, groupId: string): Promise<InviteRow[]> {
  const { data, error } = await client
    .from('group_invites')
    .select('id, expires_at, use_count, max_uses')
    .eq('group_id', groupId)
    .is('revoked_at', null)
    .order('created_at');
  if (error) throw error;
  const now = Date.now();
  return (data as Row[])
    .map((r) => ({ id: String(r.id), expiresAt: String(r.expires_at), useCount: Number(r.use_count), maxUses: Number(r.max_uses) }))
    .filter((i) => Date.parse(i.expiresAt) > now && i.useCount < i.maxUses);
}
export const revokeInvite = (c: SupabaseClient, id: string) => call(c, 'revoke_group_invite', { p_invite_id: id });

export interface InvitePreview {
  groupId: string;
  name: string;
  memberCount: number;
  alreadyMember: boolean;
}

/** Bağlantının tamamı ya da yalnızca kod yapıştırılabilir. */
export function parseInviteToken(text: string): string | null {
  return /(?:^|[^0-9a-f])([0-9a-f]{64})(?![0-9a-f])/.exec(text.trim().toLowerCase())?.[1] ?? null;
}

export async function previewInvite(client: SupabaseClient, token: string): Promise<InvitePreview> {
  const row = ((await call(client, 'preview_group_invite', { p_token: token })) as Row[])[0]!;
  return { groupId: String(row.group_id), name: String(row.group_name), memberCount: Number(row.member_count), alreadyMember: row.already_member === true };
}
export const acceptInvite = async (c: SupabaseClient, token: string, displayName: string): Promise<string> =>
  String(await call(c, 'accept_group_invite', { p_token: token, p_display_name: displayName.trim() }));

/** Motorun giderini sunucu yüküne çevirir; grup para birimi karşılıklarını sunucu hesaplar. */
export async function saveExpense(
  client: SupabaseClient,
  groupId: string,
  e: GroupExpense & { description: string; occurredOn: LocalDate },
  expectedVersion: number | null,
): Promise<void> {
  const { split } = e;
  const shares: Row[] =
    split.method === 'equal'
      ? split.members.map((m) => ({ member_id: m }))
      : split.method === 'exact'
        ? Object.entries(split.amounts)
            .filter(([, a]) => a > 0)
            .map(([m, a]) => ({ member_id: m, amount: toWire(a) }))
        : Object.entries(split.method === 'percent' ? split.basisPoints : split.shares)
            .filter(([, w]) => w > 0)
            .map(([m, w]) => ({ member_id: m, weight: w }));
  await call(client, 'save_group_expense', {
    p_expense: {
      id: e.id,
      group_id: groupId,
      description: e.description.trim(),
      occurred_on: e.occurredOn,
      total: toWire(e.total),
      currency: e.currency,
      rate_to_group: e.rateToGroupCurrency ?? null,
      split_method: split.method,
    },
    p_payers: Object.entries(e.payers).map(([m, a]) => ({ member_id: m, amount: toWire(a) })),
    p_shares: shares,
    p_expected_version: expectedVersion,
  });
}
export const deleteExpense = (c: SupabaseClient, id: string, version: number) => call(c, 'delete_group_expense', { p_expense_id: id, p_expected_version: version });

export const recordSettlement = (
  c: SupabaseClient,
  s: { id: string; groupId: string; from: string; to: string; amount: Minor; date: LocalDate; note: string },
) =>
  call(c, 'record_settlement', {
    p_group_id: s.groupId,
    p_from_member: s.from,
    p_to_member: s.to,
    p_amount: toWire(s.amount),
    p_occurred_on: s.date,
    p_note: s.note.trim() || null,
    p_id: s.id,
  });
export const respondSettlement = (c: SupabaseClient, id: string, accept: boolean) => call(c, 'respond_to_settlement', { p_settlement_id: id, p_accept: accept });
/** Ödemeyi kim onaylar: alan kişi; alan kişi uygulamayı kullanmıyorsa yönetici (sunucudaki kuralla aynı). */
export function canConfirmSettlement(group: GroupDetail, to: string): boolean {
  const me = group.members.find((m) => m.id === group.myMemberId);
  if (to === group.myMemberId) return true;
  return (me?.role === 'owner' || me?.role === 'admin') && group.members.find((m) => m.id === to)?.userId === null;
}

/** Onaylayacak kişinin kendisi kaydediyorsa ikinci bir onay istenmez. Tekrar deneme güvenlidir. */
export async function recordAndConfirmSettlement(c: SupabaseClient, s: Parameters<typeof recordSettlement>[1]) {
  await recordSettlement(c, s);
  try {
    await respondSettlement(c, s.id, true);
  } catch (e) {
    // Önceki deneme onaylamış ama yanıtı kaybolmuş olabilir.
    if ((e as { code?: string }).code !== 'PT409') throw e;
  }
}

export const withdrawSettlement = (c: SupabaseClient, id: string) => call(c, 'withdraw_settlement', { p_settlement_id: id });

// --- Kişisel deftere aktarma ---------------------------------------------------

export const bookShare = (c: SupabaseClient, expenseId: string, txId: string, walletId: string | null, categoryId: string) =>
  call(c, 'book_group_share', { p_expense_id: expenseId, p_tx_id: txId, p_wallet_id: walletId, p_category_id: categoryId });
export const unbookShare = (c: SupabaseClient, expenseId: string) => call(c, 'unbook_group_share', { p_expense_id: expenseId });
export const bookSettlement = (c: SupabaseClient, settlementId: string, txId: string, walletId: string) =>
  call(c, 'book_group_settlement', { p_settlement_id: settlementId, p_tx_id: txId, p_wallet_id: walletId });

// --- Hareketler ----------------------------------------------------------------

export interface ActivityRow {
  id: string;
  actorId: string | null;
  entity: string;
  action: string;
  at: string;
}

export async function fetchActivity(client: SupabaseClient, groupId: string): Promise<ActivityRow[]> {
  const { data, error } = await client
    .from('audit_events')
    .select('id, actor_id, entity, action, created_at')
    .eq('group_id', groupId)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data as Row[]).map((r) => ({ id: String(r.id), actorId: str(r.actor_id), entity: String(r.entity), action: String(r.action), at: String(r.created_at) }));
}
