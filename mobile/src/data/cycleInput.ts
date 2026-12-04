import {
  addDays,
  compareDates,
  cycleFor,
  isWithin,
  occurrenceDetails,
  sumMinor,
  toSpendingRecords,
  type CategoryMeta,
  type CommitmentItem,
  type CurrencyCode,
  type Cycle,
  type CycleInput,
  type IncomeItem,
  type LocalDate,
  type Minor,
} from '@tempo/financial-engine';

import type { CycleSettings } from './account';
import { toLedgerTransaction, walletClass, type Category, type LedgerRow, type Plans, type Wallet } from './finance';

/**
 * Defter, cüzdan ve planlardan motor girdisi (`CycleInput`) kurar. Saf işlevdir;
 * ekrandaki her rakam bu girdiden `evaluateCycle` ile hesaplanır (CLAUDE.md).
 *
 * Kurallar (ACCOUNTING_RULES §Faz 3):
 * - Plan yatırma değildir: planlanan gelir `expected`, gerçek gelir `received`.
 *   Bir plan oluşumuna bağlı işlem (aynı plan + `planned_on`) o oluşumun yerini
 *   alır; böylece aynı maaş hem planda hem gerçekte iki kez sayılmaz.
 * - Taahhüt oluşumu, bağlı etkin bir gider varsa ödenmiş sayılır; bağlı gider
 *   motorda o oluşumun kimliğiyle eşleşir (tempo yargısına girmez).
 * - Ters kayıt ile aslı birlikte çıkarılır (tutarları aynı gün birbirini sıfırlar);
 *   düzeltmenin yeni kaydı normal kayıttır.
 * - Harcanabilir nakit = raporlama para birimindeki harcanabilir cüzdanlar +
 *   kart borçları (genellikle negatif). Kart limiti, birikim, transfer ve alacak nakit değildir.
 * - Başka para birimindeki cüzdan ve planlar hesaba katılmaz, ayrıca listelenir
 *   (kur yoksa uydurma dönüşüm yok, ADR-029).
 */

/** Plan bağlarını bulmak için dönem başından önce bakılan gün sayısı (erken yatan maaş). */
export const LINK_LOOKBACK_DAYS = 10;

export interface PlanOccurrence {
  key: string;
  planId: string;
  kind: 'income' | 'commitment';
  name: string;
  scheduledOn: LocalDate;
  dueOn: LocalDate;
  amount: Minor;
  currency: CurrencyCode;
  /** Bu oluşumu karşılayan etkin işlem. */
  settledBy: LedgerRow | null;
  certainty?: 'confirmed' | 'estimated';
  cashImpact?: boolean;
}

export interface CycleContext {
  cycle: Cycle;
  /** Defter sorgusu için aralık (dahil). */
  fetchFrom: LocalDate;
  fetchTo: LocalDate;
  input: CycleInput;
  occurrences: PlanOccurrence[];
  /** Raporlama para birimi dışındaki cüzdanlar (toplama katılmaz). */
  foreignWallets: Wallet[];
  /** Raporlama para birimi dışındaki planların sayısı. */
  foreignPlanCount: number;
  categoryMeta: Record<string, CategoryMeta>;
  /** Defterdeki etkin (ters kaydı olmayan) dönem işlemleri, yeniden eskiye. */
  activeRows: LedgerRow[];
}

export function cycleRange(settings: CycleSettings, today: LocalDate): { cycle: Cycle; fetchFrom: LocalDate; fetchTo: LocalDate } {
  const cycle = cycleFor({ type: 'monthly', payday: settings.payday, adjust: settings.adjust }, today);
  return { cycle, fetchFrom: addDays(cycle.start, -LINK_LOOKBACK_DAYS), fetchTo: addDays(cycle.end, -1) };
}

export function categoryMetaOf(categories: readonly Category[]): Record<string, CategoryMeta> {
  const meta: Record<string, CategoryMeta> = {};
  for (const c of categories) {
    meta[c.id] = {
      id: c.id,
      kind: c.kind,
      spendingClass: c.spendingClass ?? 'variable',
      ...(c.paceExempt ? { paceExempt: true } : {}),
    };
  }
  return meta;
}

/** Ters kaydı olmayan ve kendisi ters kayıt olmayan satırlar. */
export function isEffective(row: LedgerRow): boolean {
  return row.reversesId === null && row.reversedBy === null;
}

/** Gelir işleminin tutarı: gelir kategorisi bacaklarının (negatif) toplamının tersi. */
export function incomeAmount(row: LedgerRow, currency: CurrencyCode, meta: Record<string, CategoryMeta>): Minor {
  return -sumMinor(
    row.entries
      .filter((e) => e.account.type === 'category' && e.currency === currency && meta[e.account.id]?.kind === 'income')
      .map((e) => e.amount),
  );
}

/** Gider işleminin kategori bacaklarının toplamı (pozitif = harcama). */
export function expenseAmount(row: LedgerRow, currency: CurrencyCode, meta: Record<string, CategoryMeta>): Minor {
  return sumMinor(
    row.entries
      .filter((e) => e.account.type === 'category' && e.currency === currency && meta[e.account.id]?.kind === 'expense')
      .map((e) => e.amount),
  );
}

interface BuildArgs {
  settings: CycleSettings;
  today: LocalDate;
  currency: CurrencyCode;
  wallets: readonly Wallet[];
  categories: readonly Category[];
  plans: Plans;
  ledger: readonly LedgerRow[];
}

export function buildCycleContext({ settings, today, currency, wallets, categories, plans, ledger }: BuildArgs): CycleContext {
  const { cycle, fetchFrom, fetchTo } = cycleRange(settings, today);
  const meta = categoryMetaOf(categories);
  const effective = ledger.filter(isEffective);
  const inCycle = (d: LocalDate) => isWithin(d, cycle.start, cycle.end);

  const linkKey = (planId: string, plannedOn: LocalDate) => `${planId}:${plannedOn}`;
  const settledByKey = new Map<string, LedgerRow>();
  for (const row of effective) {
    if (!row.plannedOn) continue;
    if (row.incomeSourceId) settledByKey.set(linkKey(row.incomeSourceId, row.plannedOn), row);
    if (row.commitmentId) settledByKey.set(linkKey(row.commitmentId, row.plannedOn), row);
  }

  const occurrences: PlanOccurrence[] = [];
  let foreignPlanCount = 0;
  for (const source of plans.incomes) {
    if (!source.recurrence) continue;
    if (source.currency !== currency) {
      foreignPlanCount++;
      continue;
    }
    for (const o of occurrenceDetails(source.recurrence, cycle.start, cycle.end)) {
      const key = linkKey(source.id, o.scheduledOn);
      occurrences.push({
        key,
        planId: source.id,
        kind: 'income',
        name: source.name,
        scheduledOn: o.scheduledOn,
        dueOn: o.dueOn,
        amount: source.amount,
        currency,
        settledBy: settledByKey.get(key) ?? null,
        certainty: source.certainty,
      });
    }
  }
  for (const c of plans.commitments) {
    if (c.currency !== currency) {
      foreignPlanCount++;
      continue;
    }
    for (const o of occurrenceDetails(c.recurrence, cycle.start, cycle.end)) {
      const key = linkKey(c.id, o.scheduledOn);
      occurrences.push({
        key,
        planId: c.id,
        kind: 'commitment',
        name: c.name,
        scheduledOn: o.scheduledOn,
        dueOn: o.dueOn,
        amount: c.amount,
        currency,
        settledBy: settledByKey.get(key) ?? null,
        cashImpact: c.cashImpact,
      });
    }
  }
  occurrences.sort((a, b) => compareDates(a.dueOn, b.dueOn) || a.name.localeCompare(b.name, 'tr'));

  // Gelirler: plan oluşumları (bağlıysa gerçek tutar ve tarihle) + bağsız gerçek gelirler.
  const incomes: IncomeItem[] = [];
  for (const o of occurrences) {
    if (o.kind !== 'income') continue;
    if (o.settledBy) {
      incomes.push({
        id: o.key,
        date: inCycle(o.settledBy.occurredOn) ? o.settledBy.occurredOn : o.dueOn,
        amount: incomeAmount(o.settledBy, currency, meta),
        status: 'received',
        certainty: o.certainty ?? 'confirmed',
      });
    } else {
      incomes.push({ id: o.key, date: o.dueOn, amount: o.amount, status: 'expected', certainty: o.certainty ?? 'confirmed' });
    }
  }
  // Bir oluşumu karşılamayan gelir (bağsız ya da planı sonlandırılmış/başka dönemde) alınmış sayılır.
  const consumed = new Set(occurrences.flatMap((o) => (o.settledBy ? [o.settledBy.id] : [])));
  for (const row of effective) {
    if (row.kind !== 'income' || consumed.has(row.id) || !inCycle(row.occurredOn)) continue;
    const amount = incomeAmount(row, currency, meta);
    if (amount !== 0) incomes.push({ id: row.id, date: row.occurredOn, amount, status: 'received', certainty: 'confirmed' });
  }

  // Taahhütler: bağlı etkin gider varsa ödendi.
  const commitments: CommitmentItem[] = occurrences
    .filter((o) => o.kind === 'commitment')
    .map((o) => {
      const item: CommitmentItem = { id: o.key, dueDate: o.dueOn, amount: o.amount, status: o.settledBy ? 'paid' : 'upcoming', label: o.name };
      if (o.cashImpact === false) item.cashImpact = false;
      if (o.settledBy) item.paidAmount = expenseAmount(o.settledBy, currency, meta);
      return item;
    });

  // Harcamalar: motorun dönüştürücüsü; bağlı giderin bağı oluşum kimliğine çevrilir.
  const byId = new Map(effective.map((r) => [r.id, r]));
  const spending = toSpendingRecords(
    effective.map(toLedgerTransaction),
    { start: cycle.start, endExclusive: cycle.end },
    currency,
    meta,
  ).map((record) => {
    const row = record.transactionId ? byId.get(record.transactionId) : undefined;
    const next = { ...record };
    delete next.commitmentId;
    // Bağ yalnızca bu dönemdeki bir oluşumla eşleşiyorsa korunur; yoksa gider bağsız sayılır.
    if (row && consumed.has(row.id) && row.commitmentId && row.plannedOn) next.commitmentId = linkKey(row.commitmentId, row.plannedOn);
    return next;
  });

  const local = wallets.filter((w) => w.currency === currency);
  const foreignWallets = wallets.filter((w) => w.currency !== currency && (w.archivedAt === null || w.balance !== 0));
  const cashWallets = local.filter((w) => walletClass(w) !== 'restricted');

  const input: CycleInput = {
    cycle,
    today,
    currency,
    incomes,
    commitments,
    savings: [],
    spending,
  };
  // Hiç cüzdan yoksa nakit bilinmiyor: motor nakit denetimi ve tahmin yapmaz.
  if (cashWallets.length > 0) input.spendableCash = sumMinor(cashWallets.map((w) => w.balance));

  const activeRows = effective
    .filter((r) => inCycle(r.occurredOn))
    .sort((a, b) => compareDates(b.occurredOn, a.occurredOn) || (a.createdAt < b.createdAt ? 1 : -1));

  return { cycle, fetchFrom, fetchTo, input, occurrences, foreignWallets, foreignPlanCount, categoryMeta: meta, activeRows };
}
