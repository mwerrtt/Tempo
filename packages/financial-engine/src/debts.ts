import type { CurrencyCode } from './currency';
import { addDays, addMonthsClamped, compareDates, diffDays, parseLocalDate, type LocalDate } from './date';
import { EngineError } from './errors';
import { allocateEvenly, assertPositive, sumMinor, type Minor } from './money';

export type DebtDirection = 'lent' | 'borrowed';

export type DebtEvent =
  | { type: 'payment'; date: LocalDate; amount: Minor }
  | { type: 'extension'; date: LocalDate; newDueOn: LocalDate }
  | { type: 'forgiveness'; date: LocalDate; amount: Minor };

export interface Installment {
  dueOn: LocalDate;
  amount: Minor;
}

export interface Debt {
  id: string;
  direction: DebtDirection;
  principal: Minor;
  currency: CurrencyCode;
  createdOn: LocalDate;
  dueOn?: LocalDate;
  installments?: readonly Installment[];
  events: readonly DebtEvent[];
}

export type DebtStatus = 'open' | 'partially_paid' | 'settled' | 'overdue';

export interface InstallmentStatus extends Installment {
  covered: Minor;
  remaining: Minor;
  overdue: boolean;
}

export interface DebtSummary {
  outstanding: Minor;
  paid: Minor;
  forgiven: Minor;
  status: DebtStatus;
  effectiveDueOn: LocalDate | null;
  overdueDays: number;
  installments: InstallmentStatus[] | null;
  nextDue: Installment | null;
}

export function createInstallmentPlan(principal: Minor, count: number, firstDueOn: LocalDate): Installment[] {
  assertPositive(principal, 'principal');
  const day = parseLocalDate(firstDueOn).day;
  return allocateEvenly(principal, count).map((amount, i) => ({ dueOn: addMonthsClamped(firstDueOn, i, day), amount }));
}

export function summarizeDebt(debt: Debt, today: LocalDate): DebtSummary {
  const principal = assertPositive(debt.principal, 'principal');
  if (debt.installments) {
    const planned = sumMinor(debt.installments.map((i) => i.amount));
    if (planned !== principal) throw new EngineError('INVALID_INPUT', `installments sum to ${planned}, principal is ${principal}`);
  }
  const events = [...debt.events].sort((a, b) => compareDates(a.date, b.date));
  let paid = 0;
  let forgiven = 0;
  let dueOn: LocalDate | null = debt.dueOn ?? null;
  let shiftDays = 0;
  for (const e of events) {
    if (e.type === 'payment') paid = sumMinor([paid, assertPositive(e.amount, 'payment')]);
    else if (e.type === 'forgiveness') forgiven = sumMinor([forgiven, assertPositive(e.amount, 'forgiveness')]);
    else if (debt.installments) {
      // Extension on an installment debt shifts every unpaid installment.
      const next = nextUnpaid(debt.installments, paid + forgiven, shiftDays);
      if (next) shiftDays += diffDays(next.dueOn, e.newDueOn);
    } else {
      dueOn = e.newDueOn;
    }
  }
  if (paid + forgiven > principal) {
    throw new EngineError('OVERPAYMENT', `payments (${paid + forgiven}) exceed the principal (${principal})`, { debtId: debt.id });
  }
  const outstanding = principal - paid - forgiven;

  let installments: InstallmentStatus[] | null = null;
  let nextDue: Installment | null = null;
  let overdueSince: LocalDate | null = null;
  if (debt.installments) {
    let pool = paid + forgiven;
    installments = debt.installments.map((inst, i) => {
      const covered = Math.min(inst.amount, pool);
      pool -= covered;
      const remaining = inst.amount - covered;
      const shiftedDue = isUnpaidIndex(debt.installments!, i, paid + forgiven) ? addDays(inst.dueOn, shiftDays) : inst.dueOn;
      const overdue = remaining > 0 && compareDates(shiftedDue, today) < 0;
      return { dueOn: shiftedDue, amount: inst.amount, covered, remaining, overdue };
    });
    const firstOpen = installments.find((i) => i.remaining > 0);
    nextDue = firstOpen ? { dueOn: firstOpen.dueOn, amount: firstOpen.remaining } : null;
    overdueSince = installments.find((i) => i.overdue)?.dueOn ?? null;
    dueOn = firstOpen?.dueOn ?? dueOn;
  } else if (dueOn && outstanding > 0) {
    nextDue = { dueOn, amount: outstanding };
    if (compareDates(dueOn, today) < 0) overdueSince = dueOn;
  }

  let status: DebtStatus;
  if (outstanding === 0) status = 'settled';
  else if (overdueSince) status = 'overdue';
  else if (paid > 0 || forgiven > 0) status = 'partially_paid';
  else status = 'open';

  return {
    outstanding,
    paid,
    forgiven,
    status,
    effectiveDueOn: dueOn,
    overdueDays: overdueSince ? diffDays(overdueSince, today) : 0,
    installments,
    nextDue,
  };
}

function isUnpaidIndex(installments: readonly Installment[], index: number, covered: Minor): boolean {
  let pool = covered;
  for (let i = 0; i <= index; i++) {
    const amount = installments[i]?.amount ?? 0;
    if (i === index) return pool < amount;
    pool -= Math.min(amount, pool);
  }
  return false;
}

function nextUnpaid(installments: readonly Installment[], covered: Minor, shiftDays: number): Installment | null {
  let pool = covered;
  for (const inst of installments) {
    if (pool < inst.amount) return { dueOn: addDays(inst.dueOn, shiftDays), amount: inst.amount - pool };
    pool -= inst.amount;
  }
  return null;
}

export interface DebtTotals {
  /** Money others owe me (not part of available balance until repaid). */
  receivable: Minor;
  payable: Minor;
  overdueReceivable: Minor;
  overduePayable: Minor;
}

export function debtTotals(debts: readonly Debt[], today: LocalDate, currency: CurrencyCode): DebtTotals {
  const totals: DebtTotals = { receivable: 0, payable: 0, overdueReceivable: 0, overduePayable: 0 };
  for (const d of debts) {
    if (d.currency !== currency) continue;
    const s = summarizeDebt(d, today);
    if (d.direction === 'lent') {
      totals.receivable += s.outstanding;
      if (s.status === 'overdue') totals.overdueReceivable += s.outstanding;
    } else {
      totals.payable += s.outstanding;
      if (s.status === 'overdue') totals.overduePayable += s.outstanding;
    }
  }
  return totals;
}
