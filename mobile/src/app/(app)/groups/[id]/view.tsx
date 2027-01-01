import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { useAccount } from '../../../../auth/AuthProvider';
import { categoryIcon } from '../../../../components/finance/categoryIcon';
import { Loadable } from '../../../../components/finance/Loadable';
import { WalletChoice } from '../../../../components/finance/WalletChoice';
import { ThemedText } from '../../../../components/ThemedText';
import { Banner } from '../../../../components/ui/Banner';
import { Button } from '../../../../components/ui/Button';
import { Chip, ChipGroup } from '../../../../components/ui/Chip';
import { Row, RowList } from '../../../../components/ui/RowList';
import { Screen } from '../../../../components/ui/Screen';
import { Section } from '../../../../components/ui/Section';
import type { Category, Wallet } from '../../../../data/finance';
import { bookShare, deleteExpense, memberName, unbookShare, type GroupDetail, type GroupExpenseRow } from '../../../../data/groups';
import { categoryLabel, combine, useAction, useCategories, useGroup, useWallets } from '../../../../data/hooks';
import { newId } from '../../../../data/ids';
import { KEYS, LEDGER_KEYS, useFinance } from '../../../../data/store';
import { t, type MessageKey } from '../../../../i18n';
import { money } from '../../../../lib/amount';
import { formatDate, todayIn } from '../../../../lib/dates';
import { useTheme } from '../../../../theme/ThemeProvider';

/** Kendi payını kişisel deftere aktarma. Tutarı sunucu giderden okur; başka üyeler bu kaydı görmez. */
function Booking({ group, expense, wallets, categories }: { group: GroupDetail; expense: GroupExpenseRow; wallets: Wallet[]; categories: Category[] }) {
  const { space } = useTheme();
  const { client } = useFinance();
  const action = useAction();
  const me = group.myMemberId;
  const share = expense.shares.find((s) => s.memberId === me)?.amount ?? 0;
  const paid = expense.payers.find((p) => p.memberId === me)?.amount ?? 0;
  const booking = group.bookings.find((b) => b.expenseId === expense.id);
  const stale = booking !== undefined && (booking.share !== share || booking.paid !== paid);
  const usable = wallets.filter((w) => w.archivedAt === null && w.currency === expense.currency);
  const pool = categories.filter((c) => c.kind === 'expense' && c.archivedAt === null);
  const [walletId, setWalletId] = useState<string | null>(usable.find((w) => w.isSpendable)?.id ?? null);
  const [categoryId, setCategoryId] = useState<string | null>(pool.find((c) => c.systemKey === 'dining')?.id ?? pool[0]?.id ?? null);
  const [error, setError] = useState<MessageKey | null>(null);
  if (share === 0 && paid === 0) return null;
  const invalidates = [`${KEYS.group}:${group.id}`, ...LEDGER_KEYS];

  const book = () => {
    if (paid > 0 && !walletId) return setError('book.walletRequired');
    if (!categoryId) return setError('book.categoryRequired');
    setError(null);
    void action.run('book', () => bookShare(client, expense.id, newId(), paid > 0 ? walletId : null, categoryId), invalidates);
  };

  return (
    <Section title={t('book.title')} testID="expense-booking">
      <View style={{ gap: space[4] }}>
        <ThemedText tone="secondary">{t('book.body', { share: money(share, expense.currency), paid: money(paid, expense.currency) })}</ThemedText>
        {booking && !stale ? (
          <>
            <Banner tone="ok" message={t('book.doneBody')} testID="booking-done" />
            <Button variant="text" label={t('book.undo')} onPress={() => void action.run('unbook', () => unbookShare(client, expense.id), invalidates)} loading={action.busy !== null} disabled={action.busy !== null} testID="booking-undo" />
          </>
        ) : (
          <>
            {stale ? <Banner tone="warn" message={t('book.stale')} testID="booking-stale" /> : null}
            {paid > 0 && usable.length === 0 ? <Banner tone="info" message={t('book.noWallet', { currency: expense.currency })} /> : null}
            {paid > 0 && usable.length > 0 ? <WalletChoice title={t('book.wallet')} wallets={usable} value={walletId} onChange={setWalletId} testID="booking-wallet" /> : null}
            <ChipGroup label={t('plan.form.category')}>
              {pool.map((c) => (
                <Chip key={c.id} icon={categoryIcon(c)} label={categoryLabel(c)} selected={categoryId === c.id} onPress={() => setCategoryId(c.id)} testID={`booking-category-${c.systemKey ?? c.id}`} />
              ))}
            </ChipGroup>
            {error ? <Banner tone="bad" message={t(error)} /> : null}
            <Button label={stale ? t('book.again') : t('book.save')} onPress={book} loading={action.busy !== null} disabled={action.busy !== null || (paid > 0 && usable.length === 0)} testID="booking-save" />
          </>
        )}
        {action.error ? <Banner tone="bad" message={t(action.error)} testID="booking-error" /> : null}
      </View>
    </Section>
  );
}

function Detail({ group, expense, wallets, categories, onDeleted }: { group: GroupDetail; expense: GroupExpenseRow; wallets: Wallet[]; categories: Category[]; onDeleted: () => void }) {
  const router = useRouter();
  const { client } = useFinance();
  const { profile } = useAccount();
  const action = useAction();
  const today = todayIn(profile.timezone);
  const m = (x: number) => money(x, expense.currency);
  const remove = () =>
    Alert.alert(t('expense.deleteTitle'), t('expense.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('expense.delete'),
        style: 'destructive',
        onPress: () => void action.run('delete', () => deleteExpense(client, expense.id, expense.version), [KEYS.group, KEYS.groups]).then((ok) => ok && onDeleted()),
      },
    ]);
  return (
    <>
      <Stack.Screen options={{ title: expense.description }} />
      <RowList testID="expense-facts">
        <Row label={t('goal.amount')} value={m(expense.total)} />
        {expense.currency !== group.currency ? <Row label={t('expense.inGroup')} value={money(expense.totalGroup, group.currency)} divider /> : null}
        <Row label={t('goal.date')} value={formatDate(expense.occurredOn, today)} divider />
        <Row label={t('expense.split')} value={t(`expense.split.${expense.splitMethod}`)} divider />
      </RowList>
      <Section title={t('expense.paidBy')}>
        <RowList>
          {expense.payers.map((p, i) => (
            <Row key={p.memberId} label={memberName(group, p.memberId)} value={m(p.amount)} divider={i > 0} />
          ))}
        </RowList>
      </Section>
      <Section title={t('expense.shares')}>
        <RowList>
          {expense.shares.map((s, i) => (
            <Row key={s.memberId} label={memberName(group, s.memberId)} value={m(s.amount)} divider={i > 0} testID={`expense-share-${s.memberId}`} />
          ))}
        </RowList>
      </Section>
      <Booking key={`${expense.version}`} group={group} expense={expense} wallets={wallets} categories={categories} />
      {action.error ? <Banner tone="bad" message={t(action.error)} testID="expense-view-error" /> : null}
      {group.archivedAt === null ? (
        <>
          <Button variant="secondary" label={t('expense.edit')} onPress={() => router.push({ pathname: '/groups/[id]/expense', params: { id: group.id, expense: expense.id } })} testID="expense-edit" />
          <Button variant="text" danger label={t('expense.delete')} onPress={remove} loading={action.busy !== null} disabled={action.busy !== null} testID="expense-delete" />
        </>
      ) : null}
    </>
  );
}

export default function ExpenseView() {
  const router = useRouter();
  const { id, expense: expenseId } = useLocalSearchParams<{ id: string; expense: string }>();
  const group = useGroup(id);
  const wallets = useWallets();
  const categories = useCategories();
  const state = combine<[GroupDetail | null, Wallet[], Category[]]>([group, wallets, categories]);
  const expense = group.data?.expenses.find((e) => e.id === expenseId);
  return (
    <Screen withHeader testID="expense-view-screen">
      <Loadable state={state} testID="expense-view">
        {() =>
          group.data && expense ? (
            <Detail group={group.data} expense={expense} wallets={wallets.data!} categories={categories.data!} onDeleted={() => router.back()} />
          ) : (
            <Banner tone="bad" message={t('expense.notFound')} />
          )
        }
      </Loadable>
    </Screen>
  );
}
