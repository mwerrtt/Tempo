import { describe, expect, it } from 'vitest';
import {
  EngineError, borrowTx, computeBalances, balanceOf, expenseTx, groupSettlementTx, groupShareTx, incomeTx,
  installmentCommitments, lendTx, openingBalanceTx, postTransaction, refundTx, repaymentInTx, repaymentOutTx,
  reverseTransaction, summarizePeriod, toSpendingRecords, transferTx, validateTransaction, walletBalance,
  type CategoryMeta, type LedgerTransaction,
} from '../src';

const categories: Record<string, CategoryMeta> = {
  salary: { id: 'salary', kind: 'income', spendingClass: 'variable' },
  groceries: { id: 'groceries', kind: 'expense', spendingClass: 'variable' },
  tech: { id: 'tech', kind: 'expense', spendingClass: 'discretionary' },
  travel: { id: 'travel', kind: 'expense', spendingClass: 'discretionary' },
};
const range = { start: '2026-12-01', endExclusive: '2027-01-01' };
const base = { currency: 'TRY', date: '2026-12-03' };

function ledgerOf(...txs: LedgerTransaction[]): LedgerTransaction[] {
  return txs.reduce<LedgerTransaction[]>((l, tx) => [...postTransaction(l, tx).ledger], []);
}

describe('income and expense', () => {
  it('records income and expenses against wallets', () => {
    const ledger = ledgerOf(
      openingBalanceTx({ ...base, id: 'o1', walletId: 'bank', amount: 100_000 }),
      incomeTx({ ...base, id: 'i1', walletId: 'bank', categoryId: 'salary', amount: 3_000_000 }),
      expenseTx({ ...base, id: 'e1', walletId: 'bank', categoryId: 'groceries', amount: 145_000 }),
    );
    expect(walletBalance(ledger, 'bank', 'TRY')).toBe(2_955_000);
    const s = summarizePeriod(ledger, range, 'TRY', categories);
    expect(s.income).toBe(3_000_000);
    expect(s.expense).toBe(145_000);
    expect(s.net).toBe(2_855_000);
  });

  it('a refund reduces spending and is not income', () => {
    const ledger = ledgerOf(
      expenseTx({ ...base, id: 'e1', walletId: 'bank', categoryId: 'tech', amount: 500_000 }),
      refundTx({ ...base, id: 'r1', walletId: 'bank', categoryId: 'tech', amount: 120_000 }),
    );
    const s = summarizePeriod(ledger, range, 'TRY', categories);
    expect(s.expense).toBe(380_000);
    expect(s.income).toBe(0);
  });
});

describe('transfers and credit cards', () => {
  it('a transfer is neither income nor expense', () => {
    const ledger = ledgerOf(transferTx({ ...base, id: 't1', fromWalletId: 'bank', toWalletId: 'cash', amount: 200_000 }));
    const s = summarizePeriod(ledger, range, 'TRY', categories);
    expect(s.income).toBe(0);
    expect(s.expense).toBe(0);
    expect(s.transfers).toBe(200_000);
    expect(walletBalance(ledger, 'cash', 'TRY')).toBe(200_000);
    expect(walletBalance(ledger, 'bank', 'TRY')).toBe(-200_000);
  });

  it('card purchase + card bill payment counts as ONE expense', () => {
    const ledger = ledgerOf(
      expenseTx({ ...base, id: 'e1', walletId: 'card', categoryId: 'tech', amount: 1_200_000 }),
      transferTx({ ...base, date: '2026-12-18', id: 't1', fromWalletId: 'bank', toWalletId: 'card', amount: 1_200_000 }),
    );
    const s = summarizePeriod(ledger, range, 'TRY', categories);
    expect(s.expense).toBe(1_200_000);
    expect(walletBalance(ledger, 'card', 'TRY')).toBe(0);
    expect(walletBalance(ledger, 'bank', 'TRY')).toBe(-1_200_000);
  });

  it('balances a cross-currency transfer per currency via fx', () => {
    const tx = transferTx({ ...base, id: 't1', fromWalletId: 'bank', toWalletId: 'eur', amount: 412_500, toAmount: 10_000, toCurrency: 'EUR' });
    const balances = computeBalances([tx]);
    expect(balanceOf(balances, { type: 'wallet', id: 'eur' }, 'EUR')).toBe(10_000);
    expect(balanceOf(balances, { type: 'wallet', id: 'bank' }, 'TRY')).toBe(-412_500);
  });
});

describe('debts in the ledger', () => {
  it('lending reduces cash but is not consumption; repayment is not income', () => {
    const ledger = ledgerOf(
      openingBalanceTx({ ...base, id: 'o1', walletId: 'bank', amount: 1_000_000 }),
      lendTx({ ...base, id: 'l1', walletId: 'bank', counterpartyId: 'friend', amount: 250_000 }),
      repaymentInTx({ ...base, date: '2026-12-20', id: 'p1', walletId: 'bank', counterpartyId: 'friend', amount: 100_000 }),
    );
    const s = summarizePeriod(ledger, range, 'TRY', categories);
    expect(s.expense).toBe(0);
    expect(s.income).toBe(0);
    expect(s.lent).toBe(250_000);
    expect(s.repaymentsIn).toBe(100_000);
    expect(walletBalance(ledger, 'bank', 'TRY')).toBe(850_000);
    expect(balanceOf(computeBalances(ledger), { type: 'counterparty', id: 'friend' }, 'TRY')).toBe(150_000);
  });

  it('borrowing is not income; repaying is not an expense', () => {
    const ledger = ledgerOf(
      borrowTx({ ...base, id: 'b1', walletId: 'bank', counterpartyId: 'sibling', amount: 500_000 }),
      repaymentOutTx({ ...base, id: 'b2', walletId: 'bank', counterpartyId: 'sibling', amount: 500_000 }),
    );
    const s = summarizePeriod(ledger, range, 'TRY', categories);
    expect(s.income).toBe(0);
    expect(s.expense).toBe(0);
    expect(s.borrowed).toBe(500_000);
    expect(s.repaymentsOut).toBe(500_000);
    expect(balanceOf(computeBalances(ledger), { type: 'counterparty', id: 'sibling' }, 'TRY')).toBe(0);
  });
});

describe('group expenses in the personal ledger', () => {
  it('records only my share as expense, the rest as a receivable', () => {
    const tx = groupShareTx({ ...base, id: 'g1', groupId: 'trip', groupExpenseId: 'ge1', categoryId: 'travel', share: 1_200_000, paid: 1_500_000, walletId: 'bank' });
    const ledger = ledgerOf(tx);
    const s = summarizePeriod(ledger, range, 'TRY', categories);
    expect(s.expense).toBe(1_200_000);
    expect(walletBalance(ledger, 'bank', 'TRY')).toBe(-1_500_000);
    expect(balanceOf(computeBalances(ledger), { type: 'group', id: 'trip' }, 'TRY')).toBe(300_000);
  });

  it('records consumption without cash when someone else paid, and settling is not an expense', () => {
    const ledger = ledgerOf(
      groupShareTx({ ...base, id: 'g1', groupId: 'trip', groupExpenseId: 'ge1', categoryId: 'travel', share: 1_200_000, paid: 900_000, walletId: 'bank' }),
      groupSettlementTx({ ...base, id: 's1', groupId: 'trip', walletId: 'bank', amount: 300_000, direction: 'paid' }),
    );
    const s = summarizePeriod(ledger, range, 'TRY', categories);
    expect(s.expense).toBe(1_200_000);
    expect(balanceOf(computeBalances(ledger), { type: 'group', id: 'trip' }, 'TRY')).toBe(0);
    expect(walletBalance(ledger, 'bank', 'TRY')).toBe(-1_200_000);
  });
});

describe('integrity', () => {
  it('rejects unbalanced or malformed transactions', () => {
    expect(() =>
      validateTransaction({
        id: 'x', kind: 'expense', date: '2026-12-03',
        entries: [{ account: { type: 'wallet', id: 'bank' }, amount: -100, currency: 'TRY' }, { account: { type: 'category', id: 'tech' }, amount: 99, currency: 'TRY' }],
      }),
    ).toThrow(/do not balance/);
    expect(() => expenseTx({ ...base, id: 'e', walletId: 'bank', categoryId: 'tech', amount: 0 })).toThrow(EngineError);
    expect(() => expenseTx({ ...base, id: 'e', walletId: 'bank', categoryId: 'tech', amount: 10.5 })).toThrow(EngineError);
    expect(() => transferTx({ ...base, id: 't', fromWalletId: 'a', toWalletId: 'a', amount: 1 })).toThrow(EngineError);
  });

  it('is idempotent for retries (same id or same idempotency key)', () => {
    const tx = expenseTx({ ...base, id: 'e1', idempotencyKey: 'device-1:42', walletId: 'bank', categoryId: 'tech', amount: 1_000 });
    const first = postTransaction([], tx);
    const retrySameId = postTransaction(first.ledger, tx);
    const retrySameKey = postTransaction(first.ledger, { ...tx, id: 'e1-retry' });
    expect(first.duplicate).toBe(false);
    expect(retrySameId.duplicate).toBe(true);
    expect(retrySameKey.duplicate).toBe(true);
    expect(retrySameKey.ledger).toHaveLength(1);
  });

  it('corrects by reversal instead of editing history', () => {
    const tx = expenseTx({ ...base, id: 'e1', walletId: 'bank', categoryId: 'tech', amount: 1_000 });
    const ledger = ledgerOf(tx, reverseTransaction(tx, 'e1-rev', '2026-12-04'));
    expect(walletBalance(ledger, 'bank', 'TRY')).toBe(0);
    expect(summarizePeriod(ledger, range, 'TRY', categories).expense).toBe(0);
    expect(ledger[1]?.reversesId).toBe('e1');
  });

  // AUDIT A2c: the server has no voiding (append-only ledger). The engine used to skip
  // `voided` transactions while SQL balances counted them; now both net a mistake by reversal.
  it('rejects the old voided flag instead of silently skipping the transaction', () => {
    const tx = { ...expenseTx({ ...base, id: 'e1', walletId: 'bank', categoryId: 'tech', amount: 1_000 }), voided: true };
    expect(() => validateTransaction(tx)).toThrowError(/reversal/);
    expect(() => postTransaction([], tx)).toThrowError(EngineError);
  });

  describe('reversal rules match the server (post_transaction, AUDIT A2b)', () => {
    const tx = expenseTx({ ...base, id: 'e1', walletId: 'bank', categoryId: 'tech', amount: 1_000 });
    const rev = reverseTransaction(tx, 'e1-rev', '2026-12-04');
    const codeOf = (fn: () => unknown) => {
      try {
        fn();
      } catch (e) {
        return e instanceof EngineError ? `${e.code}: ${e.message}` : String(e);
      }
      return 'no-error';
    };

    it('accepts a mirrored reversal of an existing transaction', () => {
      const { ledger } = postTransaction(ledgerOf(tx), rev);
      expect(walletBalance(ledger, 'bank', 'TRY')).toBe(0);
    });

    it('rejects a reversal whose original is unknown', () => {
      expect(codeOf(() => postTransaction([], rev))).toMatch(/INVALID_TRANSACTION: transaction to reverse not found/);
    });

    it('rejects reversing a reversal and reversing twice', () => {
      const ledger = postTransaction(ledgerOf(tx), rev).ledger;
      expect(codeOf(() => postTransaction(ledger, reverseTransaction(rev, 'e1-rev-rev', '2026-12-05')))).toMatch(/cannot be reversed/);
      expect(codeOf(() => postTransaction(ledger, { ...rev, id: 'e1-rev-2' }))).toMatch(/already been reversed/);
    });

    it('rejects a reversal with another kind or entries that do not mirror the original', () => {
      expect(codeOf(() => postTransaction(ledgerOf(tx), { ...rev, kind: 'refund' }))).toMatch(/keeps the kind/);
      const partial = expenseTx({ ...base, id: 'e1-part', walletId: 'bank', categoryId: 'tech', amount: 400 });
      const wrong = { ...rev, id: 'e1-rev-wrong', entries: partial.entries.map((e) => ({ ...e, amount: -e.amount })) };
      expect(codeOf(() => postTransaction(ledgerOf(tx), wrong))).toMatch(/must mirror/);
    });
  });
});

describe('installments (taksit)', () => {
  const purchase = expenseTx({
    ...base, id: 'tv', walletId: 'card', categoryId: 'tech', amount: 1_200_000,
    installmentPlan: { count: 6, firstDueOn: '2026-12-18' },
  });

  it('counts the first installment in the purchase cycle under the spread policy', () => {
    const records = toSpendingRecords([purchase], range, 'TRY', categories);
    expect(records).toHaveLength(1);
    expect(records[0]?.amount).toBe(200_000);
    const upfront = toSpendingRecords([purchase], range, 'TRY', categories, { installmentPolicy: 'upfront' });
    expect(upfront[0]?.amount).toBe(1_200_000);
  });

  it('turns later installments into commitments of later cycles', () => {
    const next = installmentCommitments([purchase], { start: '2027-01-01', endExclusive: '2027-02-01' }, 'TRY');
    expect(next).toEqual([
      { id: 'tv#2', dueDate: '2027-01-18', amount: 200_000, transactionId: 'tv', installmentNumber: 2, installmentCount: 6 },
    ]);
    expect(installmentCommitments([purchase], { start: '2026-12-01', endExclusive: '2027-07-01' }, 'TRY')).toHaveLength(5);
  });
});
