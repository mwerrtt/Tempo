import { groupBudgetStatus, simplifyDebts, sumMinor, type GroupExpense } from '@tempo/financial-engine';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useAccount } from '../../../../auth/AuthProvider';
import { BalanceBar } from '../../../../components/charts/BalanceBar';
import { Loadable } from '../../../../components/finance/Loadable';
import { ThemedText } from '../../../../components/ThemedText';
import { Banner } from '../../../../components/ui/Banner';
import { Button } from '../../../../components/ui/Button';
import { IconButton, ProgressBar } from '../../../../components/ui/Controls';
import { Row, RowList, useRowStyle } from '../../../../components/ui/RowList';
import { Screen } from '../../../../components/ui/Screen';
import { Section } from '../../../../components/ui/Section';
import { canConfirmSettlement, memberName, respondSettlement, withdrawSettlement, type GroupDetail, type GroupExpenseRow, type SettlementRow } from '../../../../data/groups';
import { useAction, useGroup } from '../../../../data/hooks';
import { useRefreshOnFocus } from '../../../../data/refreshOnFocus';
import { KEYS, useFinance } from '../../../../data/store';
import { t } from '../../../../i18n';
import { money } from '../../../../lib/amount';
import { formatDate, todayIn } from '../../../../lib/dates';
import { useTheme } from '../../../../theme/ThemeProvider';

/** Grup para birimindeki kesin paylarla motor gideri (bütçe toplamı için). */
const inGroupCurrency = (e: GroupExpenseRow, currency: string): GroupExpense => ({
  id: e.id,
  total: e.totalGroup,
  currency,
  payers: Object.fromEntries(e.payers.map((p) => [p.memberId, p.amountGroup])),
  split: { method: 'exact', amounts: Object.fromEntries(e.shares.map((s) => [s.memberId, s.amountGroup])) },
});

function Body({ group }: { group: GroupDetail }) {
  const { color, space, radius } = useTheme();
  const rowStyle = useRowStyle();
  const router = useRouter();
  const { client, userId } = useFinance();
  const { profile } = useAccount();
  const action = useAction();
  const today = todayIn(profile.timezone);
  const m = (x: number) => money(x, group.currency);
  const me = group.myMemberId;
  const order = group.members.map((x) => x.id);
  const isAdmin = group.members.some((x) => x.id === me && x.role !== 'member');
  const transfers = simplifyDebts(group.balances, order);
  const pending = group.settlements.filter((s) => s.status === 'pending');
  const done = group.settlements.filter((s) => s.status === 'confirmed');
  const paid = sumMinor(group.expenses.flatMap((e) => e.payers.filter((p) => p.memberId === me).map((p) => p.amountGroup)));
  const share = sumMinor(group.expenses.flatMap((e) => e.shares.filter((s) => s.memberId === me).map((s) => s.amountGroup)));
  const budget = group.budget ? groupBudgetStatus(group.expenses.map((e) => inGroupCurrency(e, group.currency)), group.currency, order, group.budget) : null;
  const archived = group.archivedAt !== null;
  const go = (path: 'expense' | 'members' | 'activity' | 'settle', params: Record<string, string> = {}) =>
    router.push({ pathname: `/groups/[id]/${path}`, params: { id: group.id, ...params } });
  // Ayrılan üye yalnızca bakiyesi kalmışsa listede durur.
  const standings = group.members
    .map((x) => ({ id: x.id, name: x.id === me ? t('group.you') : x.name, balance: group.balances.get(x.id) ?? 0, gone: x.leftAt !== null }))
    .filter((x) => !x.gone || x.balance !== 0);
  const largest = Math.max(1, ...standings.map((x) => Math.abs(x.balance)));
  const canAnswer = (s: SettlementRow) => canConfirmSettlement(group, s.to);
  const refreshes = [`${KEYS.group}:${group.id}`, KEYS.groups];

  return (
    <>
      <Stack.Screen options={{ title: group.name }} />
      <View style={{ backgroundColor: color.bg.hero, borderRadius: radius.card, padding: space[6], gap: space[1] }} accessibilityRole="summary" testID="group-hero">
        <ThemedText style={{ color: color.text.onHeroMuted }}>
          {group.myBalance === 0 ? t('group.hero.even') : group.myBalance > 0 ? t('group.hero.get') : t('group.hero.owe')}
        </ThemedText>
        <ThemedText variant="display" style={{ color: color.text.onHero }} adjustsFontSizeToFit numberOfLines={1} testID="group-balance">
          {m(Math.abs(group.myBalance))}
        </ThemedText>
        <ThemedText variant="label" style={{ color: color.text.onHeroMuted }}>
          {t('group.paidShare', { paid: m(paid), share: m(share) })}
        </ThemedText>
      </View>

      {archived ? <Banner tone="info" message={t('group.archivedNote')} /> : <Button label={t('group.addExpense')} onPress={() => go('expense')} testID="group-add-expense" />}

      {budget ? (
        <View style={{ gap: space[2] }} testID="group-budget">
          <ThemedText variant="label">
            {budget.remaining >= 0
              ? t('group.budgetLeft', { spent: m(budget.spent), limit: m(budget.budget), rest: m(budget.remaining) })
              : t('group.budgetOver', { spent: m(budget.spent), limit: m(budget.budget), over: m(-budget.remaining) })}
          </ThemedText>
          <ProgressBar value={budget.spent} max={budget.budget} label={t('group.budget')} tone="spend" />
        </View>
      ) : null}

      {standings.some((x) => x.balance !== 0) ? (
        <Section title={t('group.balances')} testID="group-balances">
          <RowList>
            {standings.map((x, i) => {
              const text = x.balance === 0 ? t('group.even') : x.balance > 0 ? t('group.gets', { x: m(x.balance) }) : t('group.owes', { x: m(-x.balance) });
              return (
                <View key={x.id} accessible accessibilityLabel={`${x.name}, ${text}`} style={[rowStyle(false, i > 0), { gap: space[2] }]} testID={`balance-${x.id}`}>
                  <View style={[styles.wrap, { columnGap: space[3] }]}>
                    <ThemedText style={styles.grow}>{x.name}</ThemedText>
                    <ThemedText variant="label" tone="secondary">
                      {text}
                    </ThemedText>
                  </View>
                  <BalanceBar value={x.balance} max={largest} />
                </View>
              );
            })}
          </RowList>
        </Section>
      ) : null}

      {pending.length > 0 ? (
        <Section title={t('settle.pending')} testID="group-pending">
          <RowList>
            {pending.map((s, i) => (
              <View key={s.id} testID={`settlement-${s.id}`}>
                <Row
                  label={t('settle.arrow', { from: memberName(group, s.from), to: memberName(group, s.to) })}
                  detail={[formatDate(s.occurredOn, today), s.note, canAnswer(s) ? null : t('settle.waiting', { name: memberName(group, s.to) })].filter(Boolean).join(', ')}
                  value={m(s.amount)}
                  divider={i > 0}
                />
                {canAnswer(s) ? (
                  <View style={[styles.row, { paddingBottom: space[4], gap: space[2] }]}>
                    <View style={styles.fill}>
                      <Button label={t('settle.confirm')} onPress={() => void action.run(s.id, () => respondSettlement(client, s.id, true), refreshes)} disabled={action.busy !== null} loading={action.busy === s.id} testID={`settle-confirm-${s.id}`} />
                    </View>
                    <View style={styles.fill}>
                      <Button variant="secondary" label={t('settle.reject')} onPress={() => void action.run('reject', () => respondSettlement(client, s.id, false), refreshes)} disabled={action.busy !== null} testID={`settle-reject-${s.id}`} />
                    </View>
                  </View>
                ) : s.createdBy === userId ? (
                  <Button variant="text" label={t('settle.withdraw')} onPress={() => void action.run('withdraw', () => withdrawSettlement(client, s.id), refreshes)} disabled={action.busy !== null} testID={`settle-withdraw-${s.id}`} />
                ) : null}
              </View>
            ))}
          </RowList>
        </Section>
      ) : null}
      {action.error ? <Banner tone="bad" message={t(action.error)} testID="group-error" /> : null}

      <Section title={t('settle.suggested')} testID="group-transfers">
        <RowList>
          {transfers.length === 0 ? <Row label={t('settle.none')} /> : null}
          {transfers.map((x, i) => {
            const allowed = !archived && (x.from === me || x.to === me || isAdmin);
            return (
              <Row
                key={`${x.from}-${x.to}`}
                label={t('settle.arrow', { from: memberName(group, x.from), to: memberName(group, x.to) })}
                value={m(x.amount)}
                divider={i > 0}
                onPress={allowed ? () => go('settle', { from: x.from, to: x.to, amount: String(x.amount) }) : undefined}
                accessibilityHint={allowed ? t('settle.recordHint') : undefined}
                testID={`transfer-${i}`}
              />
            );
          })}
        </RowList>
        {transfers.length > 0 ? (
          <ThemedText variant="caption" tone="secondary">
            {t('settle.suggestedNote')}
          </ThemedText>
        ) : null}
      </Section>

      <Section title={t('group.expenses')} testID="group-expenses">
        <RowList>
          {group.expenses.length === 0 ? <Row label={t('group.noExpenses')} /> : null}
          {group.expenses.map((e, i) => {
            const mine = e.shares.find((s) => s.memberId === me)?.amount ?? 0;
            const payer = e.payers.length === 1 ? memberName(group, e.payers[0]!.memberId) : t('group.payerCount', { n: e.payers.length });
            return (
              <Row
                key={e.id}
                label={e.description}
                detail={`${formatDate(e.occurredOn, today)}, ${t('group.paidBy', { name: payer })}, ${t('group.yourShare', { x: money(mine, e.currency) })}`}
                value={money(e.total, e.currency)}
                divider={i > 0}
                onPress={() => router.push({ pathname: '/groups/[id]/view', params: { id: group.id, expense: e.id } })}
                testID={`group-expense-${e.id}`}
              />
            );
          })}
        </RowList>
      </Section>

      {done.length > 0 ? (
        <Section title={t('settle.done')}>
          <RowList>
            {done.map((s, i) => {
              const party = s.from === me || s.to === me;
              const booked = group.bookings.some((b) => b.settlementId === s.id);
              return (
                <Row
                  key={s.id}
                  label={t('settle.arrow', { from: memberName(group, s.from), to: memberName(group, s.to) })}
                  detail={[formatDate(s.occurredOn, today), party ? (booked ? t('book.done') : t('book.notYet')) : null].filter(Boolean).join(', ')}
                  value={m(s.amount)}
                  divider={i > 0}
                  onPress={party && !booked ? () => go('settle', { book: s.id }) : undefined}
                  testID={`settled-${s.id}`}
                />
              );
            })}
          </RowList>
        </Section>
      ) : null}

      <RowList>
        <Row label={t('group.members')} icon="group" value={String(group.members.filter((x) => x.leftAt === null).length)} onPress={() => go('members')} testID="group-open-members" />
        <Row label={t('group.activity')} icon="clock" onPress={() => go('activity')} divider testID="group-open-activity" />
      </RowList>
      <ThemedText variant="caption" tone="secondary">
        {t('group.privacy')}
      </ThemedText>
    </>
  );
}

export default function GroupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const group = useGroup(id);
  useRefreshOnFocus(group.refresh);
  return (
    <Screen withHeader testID="group-screen">
      <Stack.Screen
        options={{ headerRight: () => <IconButton plain icon="refresh" label={t('group.refresh')} onPress={() => void group.refresh()} testID="group-refresh" /> }}
      />
      <Loadable state={group} testID="group">
        {() => (group.data?.myMemberId ? <Body group={group.data} /> : <Banner tone="bad" message={t('group.notFound')} />)}
      </Loadable>
    </Screen>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center' }, fill: { flex: 1 }, wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }, grow: { flexGrow: 1 } });
