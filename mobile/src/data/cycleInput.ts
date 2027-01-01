import {
  addDays,
  addMonthsClamped,
  allocateEvenly,
  compareDates,
  cycleFor,
  installmentCommitments,
  isWithin,
  occurrenceDetails,
  parseLocalDate,
  summarizeDebt,
  sumMinor,
  toSpendingRecords,
  type CashObligation,
  type CategoryMeta,
  type CommitmentItem,
  type CurrencyCode,
  type Cycle,
  type CycleInput,
  type ExpectedReceivable,
  type IncomeItem,
  type InstallmentCommitment,
  type LedgerTransaction,
  type LocalDate,
  type Minor,
  type SavingsPlanItem,
} from '@tempo/financial-engine';

import type { CycleSettings } from './account';
import type { DebtRecord } from './debts';
import { toLedgerTransaction, walletClass, type Category, type LedgerRow, type Plans, type Wallet } from './finance';
import type { CategoryLimit, SavingsGoal } from './planning';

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
 * - Hedef: aylık plan dönemden ayrılır; harcanabilir cüzdanda hedefe ayrılmış
 *   tutar nakitten düşer. Zaten birikim cüzdanında duran paranın hedefe
 *   bağlanması bu dönemin gelirinden pay almaz.
 * - Borç: vadesi bu dönemde olan borcum nakit yükümlülüğüdür; alacağım, tahsil
 *   edilene dek harcanabilir sayılmaz.
 * - Taksit: alışverişin yalnızca ilk taksiti o dönemin harcamasıdır, kalanlar
 *   vade dönemlerinde sabit giderdir. Kart borcunun ileri dönem taksitleri
 *   bugünkü nakitten düşülmez.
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
  /** Bu dönemde vadesi gelen (ilk taksit dışındaki) kart taksitleri. */
  installments: (InstallmentCommitment & { label: string | null })[];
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
  goals?: readonly SavingsGoal[];
  limits?: readonly CategoryLimit[];
  debts?: readonly DebtRecord[];
  /** Açık taksitli alışverişler (bu dönemdekiler dahil). */
  installmentPurchases?: readonly LedgerTransaction[];
}

export function buildCycleContext({
  settings,
  today,
  currency,
  wallets,
  categories,
  plans,
  ledger,
  goals = [],
  limits = [],
  debts = [],
  installmentPurchases = [],
}: BuildArgs): CycleContext {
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

  // Kart taksitleri: 2. ve sonraki taksitler vade dönemlerinin sabit gideri. Kart borcu
  // zaten nakitten düştüğü için nakit etkisi ikinci kez sayılmaz.
  const range = { start: cycle.start, endExclusive: cycle.end };
  const installments = installmentCommitments(installmentPurchases, range, currency).map((i) => ({
    ...i,
    label: installmentPurchases.find((p) => p.id === i.transactionId)?.description ?? null,
  }));
  for (const i of installments) {
    commitments.push({
      id: i.id,
      dueDate: i.dueDate,
      amount: i.amount,
      status: compareDates(i.dueDate, today) <= 0 ? 'paid' : 'upcoming',
      cashImpact: false,
    });
  }

  // Harcamalar: motorun dönüştürücüsü; bağlı giderin bağı oluşum kimliğine çevrilir.
  const byId = new Map(effective.map((r) => [r.id, r]));
  const spending = toSpendingRecords(
    effective.map(toLedgerTransaction),
    range,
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
    savings: savingsItems(goals, wallets, effective, currency, inCycle),
    spending,
  };
  const budgets = limits.filter((l) => l.currency === currency);
  if (budgets.length > 0) input.categoryBudgets = budgets.map((l) => ({ categoryId: l.categoryId, limit: l.limit, warnAt: l.warnAtBp / 10_000 }));
  const { obligations, receivables } = debtItems(debts, currency, today, cycle);
  if (obligations.length > 0) input.cashObligations = obligations;
  if (receivables.length > 0) input.receivables = receivables;
  // Hiç cüzdan yoksa nakit bilinmiyor: motor nakit denetimi ve tahmin yapmaz.
  if (cashWallets.length > 0) {
    const earmarked = goals
      .filter((g) => g.completedAt === null && cashWallets.some((w) => w.id === g.walletId))
      .map((g) => -Math.max(0, g.saved));
    input.spendableCash = sumMinor([
      ...cashWallets.map((w) => w.balance),
      ...earmarked,
      laterInstallments(installmentPurchases, new Set(cashWallets.map((w) => w.id)), currency, cycle.end),
    ]);
  }

  const activeRows = effective
    .filter((r) => inCycle(r.occurredOn))
    .sort((a, b) => compareDates(b.occurredOn, a.occurredOn) || (a.createdAt < b.createdAt ? 1 : -1));

  return { cycle, fetchFrom, fetchTo, input, occurrences, foreignWallets, foreignPlanCount, categoryMeta: meta, installments, activeRows };
}

/** Hedeflerin bu dönemki planı ve bu dönemin parasından yapılan katkı. */
function savingsItems(
  goals: readonly SavingsGoal[],
  wallets: readonly Wallet[],
  ledger: readonly LedgerRow[],
  currency: CurrencyCode,
  inCycle: (d: LocalDate) => boolean,
): SavingsPlanItem[] {
  const restricted = (id: string | null | undefined) => {
    const w = wallets.find((x) => x.id === id);
    return w !== undefined && walletClass(w) === 'restricted';
  };
  const items: SavingsPlanItem[] = [];
  for (const goal of goals) {
    if (goal.currency !== currency) continue;
    let fromCash = 0;
    let fromSavings = 0;
    for (const c of goal.contributions) {
      if (!inCycle(c.occurredOn)) continue;
      const row = c.transactionId ? ledger.find((r) => r.id === c.transactionId) : undefined;
      const other = row?.entries.map((e) => e.account).find((a) => a.type === 'wallet' && a.id !== goal.walletId);
      const alreadySaved = row ? restricted(other?.type === 'wallet' ? other.id : null) : restricted(goal.walletId);
      if (alreadySaved) fromSavings += c.amount;
      else fromCash += c.amount;
    }
    const planned = goal.completedAt === null ? (goal.plannedMonthly ?? 0) : 0;
    const cash = Math.max(0, fromCash);
    // Birikimde duran paranın hedefe bağlanması planı karşılar, ama plandan fazlası gelirden düşmez.
    const contributed = cash + Math.min(Math.max(0, planned - cash), Math.max(0, fromSavings));
    if (planned > 0 || contributed > 0) items.push({ goalId: goal.id, planned, contributed });
  }
  return items;
}

/** Vadesi bu dönemde (ya da geçmiş) borçlarım yükümlülük, alacaklarım beklenen giriştir. */
function debtItems(debts: readonly DebtRecord[], currency: CurrencyCode, today: LocalDate, cycle: Cycle) {
  const obligations: CashObligation[] = [];
  const receivables: ExpectedReceivable[] = [];
  for (const d of debts) {
    if (d.currency !== currency) continue;
    for (const due of openDebtDues(d, today)) {
      if (compareDates(due.dueOn, cycle.end) >= 0) continue;
      const item = { id: `${d.id}:${due.dueOn}`, date: compareDates(due.dueOn, today) < 0 ? today : due.dueOn, amount: due.amount };
      if (d.direction === 'borrowed') obligations.push({ ...item, label: d.person });
      else receivables.push(item);
    }
  }
  return { obligations, receivables };
}

/** Borcun ödenmemiş vadeleri (taksitliyse her taksit ayrı). Vadesiz borç dönmez. */
export function openDebtDues(debt: DebtRecord, today: LocalDate): { dueOn: LocalDate; amount: Minor }[] {
  const s = summarizeDebt(debt, today);
  if (s.installments) return s.installments.filter((i) => i.remaining > 0).map((i) => ({ dueOn: i.dueOn, amount: i.remaining }));
  return s.nextDue ? [s.nextDue] : [];
}

/** Kart borcunun içindeki, vadesi dönem sonundan sonra gelen taksitlerin toplamı. */
function laterInstallments(purchases: readonly LedgerTransaction[], cashWallets: ReadonlySet<string>, currency: CurrencyCode, end: LocalDate): Minor {
  const later: Minor[] = [];
  for (const p of purchases) {
    const plan = p.installmentPlan;
    const fromCash = p.entries.some((e) => e.account.type === 'wallet' && cashWallets.has(e.account.id));
    const spent = sumMinor(p.entries.filter((e) => e.account.type === 'category' && e.currency === currency).map((e) => e.amount));
    if (!plan || !fromCash || spent <= 0) continue;
    const day = parseLocalDate(plan.firstDueOn).day;
    allocateEvenly(spent, plan.count).forEach((amount, i) => {
      if (i > 0 && compareDates(addMonthsClamped(plan.firstDueOn, i, day), end) >= 0) later.push(amount);
    });
  }
  return sumMinor(later);
}
