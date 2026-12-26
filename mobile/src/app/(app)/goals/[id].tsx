import { addDays, compareDates } from '@tempo/financial-engine';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { useAccount } from '../../../auth/AuthProvider';
import { GoalSteps } from '../../../components/charts/GoalSteps';
import { AmountField } from '../../../components/finance/AmountField';
import { DateField } from '../../../components/finance/DateField';
import { GOAL_TONE } from '../../../components/finance/goalTone';
import { Loadable } from '../../../components/finance/Loadable';
import { WalletChoice } from '../../../components/finance/WalletChoice';
import { ThemedText } from '../../../components/ThemedText';
import { Badge } from '../../../components/ui/Badge';
import { Banner } from '../../../components/ui/Banner';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { Row, RowList } from '../../../components/ui/RowList';
import { Screen } from '../../../components/ui/Screen';
import { Section } from '../../../components/ui/Section';
import { Segmented } from '../../../components/ui/Segmented';
import type { Wallet } from '../../../data/finance';
import { evaluateGoal, goalPercent } from '../../../data/goalView';
import { combine, useAction, useGoals, useWallets } from '../../../data/hooks';
import { newId } from '../../../data/ids';
import { addContribution, removeContribution, setGoalState, type GoalContribution, type SavingsGoal } from '../../../data/planning';
import { KEYS, LEDGER_KEYS, useFinance } from '../../../data/store';
import { t, type MessageKey } from '../../../i18n';
import { money, parseAmount } from '../../../lib/amount';
import { formatDate, todayIn } from '../../../lib/dates';
import { useTheme } from '../../../theme/ThemeProvider';

/** Para ekle / geri al. Başka cüzdan seçilirse para taşınır; seçilmezse hedefin cüzdanında yalnızca ayrılır. */
function ContributionForm({ goal, wallets, today }: { goal: SavingsGoal; wallets: Wallet[]; today: string }) {
  const { space } = useTheme();
  const { client } = useFinance();
  const action = useAction();
  const [ids, setIds] = useState(() => ({ id: newId(), transactionId: newId() }));
  const [mode, setMode] = useState<'add' | 'withdraw'>('add');
  const [text, setText] = useState('');
  const [date, setDate] = useState(today);
  const others = wallets.filter((w) => w.archivedAt === null && w.kind !== 'credit_card' && w.currency === goal.currency && w.id !== goal.walletId);
  const [otherId, setOtherId] = useState<string | null>(others.find((w) => w.isSpendable)?.id ?? null);
  const [error, setError] = useState<MessageKey | null>(null);
  const own = wallets.find((w) => w.id === goal.walletId);

  const save = () => {
    const parsed = parseAmount(text, goal.currency);
    if (!parsed.ok) return setError(parsed.key);
    if (mode === 'withdraw' && parsed.value > goal.saved) return setError('goal.withdrawTooMuch');
    setError(null);
    const amount = mode === 'add' ? parsed.value : -parsed.value;
    void action
      .run('contribute', () => addContribution(client, { ...ids, goalId: goal.id, amount, date, otherWalletId: otherId }), [KEYS.goals, ...LEDGER_KEYS])
      .then((ok) => {
        if (!ok) return;
        setText('');
        setIds({ id: newId(), transactionId: newId() });
      });
  };

  return (
    <Section title={t('goal.contribute')} testID="goal-contribute">
      <View style={{ gap: space[4] }}>
        <Segmented
          label={t('goal.contribute')}
          segments={[
            { value: 'add', label: t('goal.addMoney') },
            { value: 'withdraw', label: t('goal.withdraw'), disabled: goal.saved <= 0 },
          ]}
          value={mode}
          onChange={setMode}
          testID="goal-mode"
        />
        <AmountField label={t('goal.amount')} value={text} onChangeText={setText} currency={goal.currency} error={error} testID="goal-amount" />
        <WalletChoice
          title={mode === 'add' ? t('goal.from') : t('goal.to')}
          wallets={others}
          value={otherId}
          onChange={setOtherId}
          none={{ label: t('goal.earmark'), detail: t('goal.earmarkDetail', { wallet: own?.name ?? '—' }) }}
          testID="goal-other-wallet"
        />
        <DateField label={t('goal.date')} value={date} onChange={(d) => setDate(d ?? today)} today={today} min={addDays(today, -120)} max={today} testID="goal-date" />
        {action.error ? <Banner tone="bad" message={t(action.error)} testID="goal-contribute-error" /> : null}
        <Button label={mode === 'add' ? t('goal.addMoney') : t('goal.withdraw')} onPress={save} loading={action.busy !== null} disabled={action.busy !== null} testID="goal-contribute-save" />
      </View>
    </Section>
  );
}

function Detail({ goal, wallets, onRemoved }: { goal: SavingsGoal; wallets: Wallet[]; onRemoved: () => void }) {
  const { space } = useTheme();
  const router = useRouter();
  const { client } = useFinance();
  const { profile } = useAccount();
  const action = useAction();
  const today = todayIn(profile.timezone);
  const e = evaluateGoal(goal, today);
  const pct = goalPercent(goal);
  const open = goal.completedAt === null;
  const m = (x: number) => money(x, goal.currency);

  const change = (state: 'completed' | 'active' | 'deleted') =>
    void action.run(state, () => setGoalState(client, goal.id, state), [KEYS.goals]).then((ok) => ok && state === 'deleted' && onRemoved());
  const confirm = (title: MessageKey, body: MessageKey, label: MessageKey, run: () => void) =>
    Alert.alert(t(title), t(body), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t(label), style: 'destructive', onPress: run },
    ]);
  const undo = (c: GoalContribution) =>
    confirm('goal.undoTitle', c.transactionId ? 'goal.undoBodyMoved' : 'goal.undoBody', 'goal.undo', () =>
      void action.run('undo', () => removeContribution(client, c.id), [KEYS.goals, ...LEDGER_KEYS]),
    );

  return (
    <>
      <Stack.Screen options={{ title: goal.name }} />
      <Card testID="goal-summary">
        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space[3] }}>
          <ThemedText variant="display" style={{ flexGrow: 1 }}>{`%${pct}`}</ThemedText>
          <Badge label={open ? t(`goal.status.${e.status}`) : t('goal.status.closed')} tone={open ? GOAL_TONE[e.status] : 'neutral'} testID="goal-status" />
        </View>
        <GoalSteps percent={pct} height={120} wide />
        <ThemedText variant="amount" testID="goal-saved">
          {t('goals.ofPlan', { done: m(goal.saved), planned: m(goal.target) })}
        </ThemedText>
      </Card>

      {open ? (
        <RowList testID="goal-facts">
          <Row label={t('goal.remaining')} value={m(e.requirement.remaining)} />
          <Row label={t('goal.form.monthly')} value={goal.plannedMonthly ? m(goal.plannedMonthly) : t('goal.noPlan')} divider />
          {goal.deadline ? <Row label={t('goal.form.deadline')} value={formatDate(goal.deadline, today)} divider /> : null}
          {goal.deadline && !e.requirement.isComplete ? <Row label={t('goal.requiredMonthly')} value={m(e.requirement.perMonth)} divider testID="goal-required" /> : null}
          {e.projectedCompletion && !e.requirement.isComplete ? <Row label={t('goal.projected')} value={formatDate(e.projectedCompletion, today)} divider /> : null}
        </RowList>
      ) : null}
      {open && e.requirement.isComplete ? (
        <>
          <Banner tone="info" message={t('goal.reached')} testID="goal-reached" />
          <Button label={t('goal.close')} onPress={() => change('completed')} loading={action.busy === 'completed'} disabled={action.busy !== null} testID="goal-close" />
        </>
      ) : null}

      {open ? <ContributionForm key={goal.saved} goal={goal} wallets={wallets} today={today} /> : null}

      <Section title={t('goal.history')}>
        <RowList>
          {goal.contributions.length === 0 ? <Row label={t('goal.noHistory')} /> : null}
          {[...goal.contributions]
            .sort((a, b) => compareDates(b.occurredOn, a.occurredOn))
            .map((c, i) => (
              <Row
                key={c.id}
                label={c.amount > 0 ? t('goal.addMoney') : t('goal.withdraw')}
                detail={`${formatDate(c.occurredOn, today)}, ${c.transactionId ? t('goal.moved') : t('goal.earmarked')}`}
                value={money(c.amount, goal.currency, { signDisplay: 'always' })}
                divider={i > 0}
                onPress={open ? () => undo(c) : undefined}
                accessibilityHint={open ? t('goal.undoHint') : undefined}
                testID={`goal-contribution-${c.id}`}
              />
            ))}
        </RowList>
      </Section>

      {action.error ? <Banner tone="bad" message={t(action.error)} testID="goal-error" /> : null}
      {open ? (
        <>
          <Button variant="secondary" label={t('goal.edit')} onPress={() => router.push({ pathname: '/goals/edit', params: { id: goal.id } })} testID="goal-edit" />
          {!e.requirement.isComplete ? (
            <Button variant="text" label={t('goal.close')} onPress={() => confirm('goal.closeTitle', 'goal.closeBody', 'goal.close', () => change('completed'))} disabled={action.busy !== null} testID="goal-close" />
          ) : null}
        </>
      ) : (
        <Button variant="secondary" label={t('goal.reopen')} onPress={() => change('active')} loading={action.busy === 'active'} disabled={action.busy !== null} testID="goal-reopen" />
      )}
      <Button variant="text" danger label={t('goal.delete')} onPress={() => confirm('goal.deleteTitle', 'goal.deleteBody', 'goal.delete', () => change('deleted'))} disabled={action.busy !== null} testID="goal-delete" />
    </>
  );
}

export default function GoalDetail() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const goals = useGoals();
  const wallets = useWallets();
  const state = combine<[SavingsGoal[], Wallet[]]>([goals, wallets]);
  const goal = goals.data?.find((g) => g.id === id);
  return (
    <Screen withHeader testID="goal-screen">
      <Loadable state={state} testID="goal">
        {() => (goal && wallets.data ? <Detail goal={goal} wallets={wallets.data} onRemoved={() => router.back()} /> : <Banner tone="bad" message={t('goal.notFound')} />)}
      </Loadable>
    </Screen>
  );
}
