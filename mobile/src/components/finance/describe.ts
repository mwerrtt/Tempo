import type { CurrencyCode, Minor } from '@tempo/financial-engine';

import type { Category, LedgerRow, Wallet } from '../../data/finance';
import { categoryLabel } from '../../data/hooks';
import { t } from '../../i18n';
import { money } from '../../lib/amount';

export interface RowDescription {
  title: string;
  /** Cüzdan adı ya da "A → B". */
  walletLine: string;
  /** Gösterilen tutar metni (işaretli). */
  amountText: string;
  direction: 'in' | 'out' | 'neutral';
  isCardPayment: boolean;
  walletIds: string[];
  categoryId: string | null;
  amount: Minor;
  currency: CurrencyCode;
}

const sign = (amount: Minor, currency: CurrencyCode) => money(amount, currency, { signDisplay: 'always' });

/**
 * Defter satırının kullanıcıya görünen özeti. Gider eksi, gelir ve iade artı;
 * transfer ve kart ödemesi nötr gösterilir (gider sayılmaz).
 */
export function describeRow(row: LedgerRow, wallets: readonly Wallet[], categories: readonly Category[]): RowDescription {
  const walletName = (id: string) => wallets.find((w) => w.id === id)?.name ?? '—';
  const walletEntries = row.entries.filter((e) => e.account.type === 'wallet');
  const categoryAccount = row.entries.map((e) => e.account).find((a) => a.type === 'category');
  const category = categoryAccount?.type === 'category' ? categories.find((c) => c.id === categoryAccount.id) : undefined;
  const walletIds = walletEntries.map((e) => (e.account.type === 'wallet' ? e.account.id : ''));
  const base = { walletIds, categoryId: category?.id ?? null };

  if (row.kind === 'transfer') {
    const from = walletEntries.find((e) => e.amount < 0);
    const to = walletEntries.find((e) => e.amount > 0);
    const fromId = from?.account.type === 'wallet' ? from.account.id : '';
    const toId = to?.account.type === 'wallet' ? to.account.id : '';
    const toWallet = wallets.find((w) => w.id === toId);
    const isCardPayment = toWallet?.kind === 'credit_card';
    const out = from ? money(-from.amount, from.currency) : '';
    const inn = to && from && to.currency !== from.currency ? ` → ${money(to.amount, to.currency)}` : '';
    return {
      ...base,
      title: isCardPayment ? t('tx.kind.cardPayment') : t('tx.kind.transfer'),
      walletLine: `${walletName(fromId)} → ${walletName(toId)}`,
      amountText: `${out}${inn}`,
      direction: 'neutral',
      isCardPayment,
      amount: from ? -from.amount : 0,
      currency: from?.currency ?? '',
    };
  }

  const wallet = walletEntries[0];
  const amount = wallet?.amount ?? 0;
  const currency = wallet?.currency ?? '';
  const title = category ? categoryLabel(category) : t(`tx.kind.${row.kind}`);
  return {
    ...base,
    title: row.kind === 'refund' ? `${title} · ${t('tx.kind.refund')}` : title,
    walletLine: wallet?.account.type === 'wallet' ? walletName(wallet.account.id) : '—',
    amountText: sign(amount, currency),
    direction: amount > 0 ? 'in' : amount < 0 ? 'out' : 'neutral',
    isCardPayment: false,
    amount,
    currency,
  };
}
