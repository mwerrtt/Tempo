import type { Entry } from '@tempo/financial-engine';

import type { Category, LedgerRow, Plans, Wallet } from '../data/finance';

/** Sentetik defter parçaları (nötr kimlikler, gerçek kişi yok). */
export const TL = (major: number) => major * 100;

export const cat = (id: string, kind: Category['kind'], spendingClass: Category['spendingClass'] = null): Category => ({
  id,
  systemKey: id,
  name: null,
  kind,
  spendingClass,
  paceExempt: false,
  sortOrder: 0,
  archivedAt: null,
});

export const wallet = (id: string, balance: number, extra: Partial<Wallet> = {}): Wallet => ({
  id,
  name: id,
  kind: 'bank',
  currency: 'TRY',
  isSpendable: true,
  creditLimit: null,
  statementDay: null,
  paymentDueDay: null,
  sortOrder: 0,
  archivedAt: null,
  balance,
  entryCount: 1,
  ...extra,
});

export const we = (id: string, amount: number, currency = 'TRY'): Entry => ({ account: { type: 'wallet', id }, amount, currency });
export const ce = (id: string, amount: number, currency = 'TRY'): Entry => ({ account: { type: 'category', id }, amount, currency });
export const fxe = (amount: number, currency: string): Entry => ({ account: { type: 'fx' }, amount, currency });

let seq = 0;
export const resetSeq = () => {
  seq = 0;
};
export const ledgerRow = (kind: LedgerRow['kind'], date: string, entries: Entry[], extra: Partial<LedgerRow> = {}): LedgerRow => ({
  id: `t${++seq}`,
  kind,
  occurredOn: date,
  description: null,
  createdAt: `2026-12-01T00:00:${String(seq).padStart(2, '0')}Z`,
  reversesId: null,
  replacesId: null,
  reversedBy: null,
  replacedBy: null,
  commitmentId: null,
  incomeSourceId: null,
  plannedOn: null,
  unplannedEssential: false,
  installmentCount: null,
  installmentFirstDue: null,
  fx: null,
  reporting: null,
  entries,
  ...extra,
});

/** 30.000 TL maaş (ayın 1'i) ve 12.000 TL kira (ayın 3'ü). */
export const basePlans: Plans = {
  incomes: [
    {
      id: 'inc',
      name: 'Maaş',
      amount: TL(30_000),
      currency: 'TRY',
      certainty: 'confirmed',
      recurrence: { freq: 'monthly', start: '2026-01-01', dayOfMonth: 1 },
      walletId: 'bank',
      categoryId: 'salary',
    },
  ],
  commitments: [
    {
      id: 'kira',
      name: 'Kira',
      kind: 'rent',
      amount: TL(12_000),
      currency: 'TRY',
      recurrence: { freq: 'monthly', start: '2026-01-03', dayOfMonth: 3 },
      cashImpact: true,
      walletId: 'bank',
      categoryId: 'rent',
      reminderDays: null,
    },
  ],
};
