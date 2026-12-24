import type { SupabaseClient } from '@supabase/supabase-js';
import type { CurrencyCode, Debt, DebtDirection, DebtEvent, Installment, LocalDate, Minor } from '@tempo/financial-engine';

import { fromWire, toWire } from './money';

/**
 * Kişisel borç ve alacaklar. Durum ve kalan tutar saklanmaz; motorun
 * `summarizeDebt` işlevi olaylardan hesaplar. Para hareketi seçilen cüzdana
 * sunucuda aynı işlemde yazılır.
 */
type Row = Record<string, unknown>;
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null);

export type DebtEventRow = DebtEvent & { id: string; transactionId: string | null };

export interface DebtRecord extends Debt {
  person: string;
  counterpartyId: string;
  note: string | null;
  events: DebtEventRow[];
}

export interface Person {
  id: string;
  name: string;
}

export interface DebtData {
  debts: DebtRecord[];
  people: Person[];
}

export async function fetchDebts(client: SupabaseClient): Promise<DebtData> {
  const [debts, installments, events, people] = await Promise.all([
    client.from('debts').select('id, counterparty_id, direction, principal, currency, created_on, due_on, note').is('deleted_at', null).order('created_on').order('created_at'),
    client.from('debt_installments').select('debt_id, seq, due_on, amount').order('seq'),
    client.from('debt_events').select('id, debt_id, type, occurred_on, amount, new_due_on, transaction_id').order('occurred_on').order('created_at'),
    client.from('counterparties').select('id, display_name').is('archived_at', null).order('display_name'),
  ]);
  for (const r of [debts, installments, events, people]) if (r.error) throw r.error;
  const names = (people.data as Row[]).map((p) => ({ id: String(p.id), name: String(p.display_name) }));
  return {
    people: names,
    debts: (debts.data as Row[]).map((d) => {
      const id = String(d.id);
      const plan: Installment[] = (installments.data as Row[]).filter((i) => i.debt_id === id).map((i) => ({ dueOn: String(i.due_on), amount: fromWire(i.amount) }));
      const dueOn = str(d.due_on);
      return {
        id,
        counterpartyId: String(d.counterparty_id),
        person: names.find((p) => p.id === d.counterparty_id)?.name ?? '—',
        direction: d.direction as DebtDirection,
        principal: fromWire(d.principal),
        currency: String(d.currency).trim(),
        createdOn: String(d.created_on),
        note: str(d.note),
        ...(dueOn ? { dueOn } : {}),
        ...(plan.length > 0 ? { installments: plan } : {}),
        events: (events.data as Row[]).filter((e) => e.debt_id === id).map(parseEvent),
      };
    }),
  };
}

function parseEvent(e: Row): DebtEventRow {
  const base = { id: String(e.id), date: String(e.occurred_on), transactionId: str(e.transaction_id) };
  if (e.type === 'extension') return { ...base, type: 'extension', newDueOn: String(e.new_due_on) };
  return { ...base, type: e.type === 'forgiveness' ? 'forgiveness' : 'payment', amount: fromWire(e.amount) };
}

export interface DebtInput {
  id: string;
  transactionId: string;
  personId: string | null;
  personName: string;
  direction: DebtDirection;
  principal: Minor;
  currency: CurrencyCode;
  createdOn: LocalDate;
  dueOn: LocalDate | null;
  installments: Installment[];
  note: string;
  /** Verilirse borcun parası bu cüzdandan çıkar ya da bu cüzdana girer. */
  walletId: string | null;
}

export async function createDebt(client: SupabaseClient, d: DebtInput): Promise<void> {
  const { error } = await client.rpc('create_debt', {
    p_debt: {
      id: d.id,
      counterparty_id: d.personId,
      counterparty_name: d.personId ? null : d.personName.trim(),
      direction: d.direction,
      principal: toWire(d.principal),
      currency: d.currency,
      created_on: d.createdOn,
      due_on: d.dueOn,
      note: d.note.trim() || null,
      installments: d.installments.map((i) => ({ due_on: i.dueOn, amount: toWire(i.amount) })),
      wallet_id: d.walletId,
      transaction_id: d.walletId ? d.transactionId : null,
    },
  });
  if (error) throw error;
}

export type DebtEventInput = { id: string; transactionId: string; debtId: string; date: LocalDate } & (
  | { type: 'payment'; amount: Minor; walletId: string | null }
  | { type: 'forgiveness'; amount: Minor }
  | { type: 'extension'; newDueOn: LocalDate }
);

export async function addDebtEvent(client: SupabaseClient, e: DebtEventInput): Promise<void> {
  const walletId = e.type === 'payment' ? e.walletId : null;
  const { error } = await client.rpc('add_debt_event', {
    p_event: {
      id: e.id,
      debt_id: e.debtId,
      type: e.type,
      occurred_on: e.date,
      amount: e.type === 'extension' ? null : toWire(e.amount),
      new_due_on: e.type === 'extension' ? e.newDueOn : null,
      wallet_id: walletId,
      transaction_id: walletId ? e.transactionId : null,
    },
  });
  if (error) throw error;
}

export async function removeDebtEvent(client: SupabaseClient, id: string): Promise<void> {
  const { error } = await client.rpc('remove_debt_event', { p_event_id: id });
  if (error) throw error;
}

export async function deleteDebt(client: SupabaseClient, id: string): Promise<void> {
  const { error } = await client.rpc('delete_debt', { p_debt_id: id });
  if (error) throw error;
}
