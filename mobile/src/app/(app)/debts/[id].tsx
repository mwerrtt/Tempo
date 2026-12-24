import { addDays, maxDate, summarizeDebt } from '@tempo/financial-engine';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { useAccount } from '../../../auth/AuthProvider';
import { AmountField } from '../../../components/finance/AmountField';
import { DateField } from '../../../components/finance/DateField';
import { DEBT_TONE } from '../../../components/finance/debtTone';
import { Loadable } from '../../../components/finance/Loadable';
import { WalletChoice } from '../../../components/finance/WalletChoice';
import { ThemedText } from '../../../components/ThemedText';
import { Badge } from '../../../components/ui/Badge';
import { Banner } from '../../../components/ui/Banner';
import { Button } from '../../../components/ui/Button';
import { ProgressBar } from '../../../components/ui/Controls';
import { Row, RowList } from '../../../components/ui/RowList';
import { Screen } from '../../../components/ui/Screen';
import { Section } from '../../../components/ui/Section';
import { Segmented } from '../../../components/ui/Segmented';
import { addDebtEvent, deleteDebt, removeDebtEvent, type DebtData, type DebtRecord } from '../../../data/debts';
import type { Wallet } from '../../../data/finance';
import { combine, useAction, useDebts, useWallets } from '../../../data/hooks';
import { newId } from '../../../data/ids';
import { KEYS, LEDGER_KEYS, useFinance } from '../../../data/store';
import { t, type MessageKey } from '../../../i18n';
import { amountInputText, money, parseAmount } from '../../../lib/amount';
import { formatDate, todayIn } from '../../../lib/dates';
import { useTheme } from '../../../theme/ThemeProvider';

type EventKind = 'payment' | 'extension' | 'forgiveness';
const INVALIDATES = [KEYS.debts, ...LEDGER_KEYS];

function EventForm({ debt, wallets, today }: { debt: DebtRecord; wallets: Wallet[]; today: string }) {
  const { space } = useTheme();
  const { client } = useFinance();
  const action = useAction();
  const s = summarizeDebt(debt, today);
  const [ids] = useState(() => ({ id: newId(), transactionId: newId() }));
  const [kind, setKind] = useState<EventKind>('payment');
  const [text, setText] = useState(amountInputText(s.nextDue?.amount ?? s.outstanding, debt.currency));
  const [date, setDate] = useState(today);
  const [newDue, setNewDue] = useState<string | null>(null);
  const [walletId, setWalletId] = useState<string | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);
  const lent = debt.direction === 'lent';
  const usable = wallets.filter((w) => w.archivedAt === null && w.kind !== 'credit_card' && w.currency === debt.currency);

  const save = () => {
    setError(null);
    const base = { ...ids, debtId: debt.id, date };
    if (kind === 'extension') {
      if (!newDue) return setError('debt.newDueRequired');
      return void action.run('event', () => addDebtEvent(client, { ...base, date: today, type: 'extension', newDueOn: newDue }), INVALIDATES);
    }
    const parsed = parseAmount(text, debt.currency);
    if (!parsed.ok) return setError(parsed.key);
    if (parsed.value > s.outstanding) return setError('debt.tooMuch');
    const amount = parsed.value;
    void action.run(
      'event',
      () => addDebtEvent(client, kind === 'payment' ? { ...base, type: 'payment', amount, walletId } : { ...base, type: 'forgiveness', amount }),
      INVALIDATES,
    );
  };

  return (
    <Section title={t('debt.addEvent')} testID="debt-event">
      <View style={{ gap: space[4] }}>
        <Segmented
          label={t('debt.addEvent')}
          segments={[
            { value: 'payment', label: t('debt.event.payment') },
            { value: 'extension', label: t('debt.event.extension'), disabled: s.nextDue === null },
            { value: 'forgiveness', label: t('debt.event.forgiveness') },
          ]}
          value={kind}
          onChange={setKind}
          testID="debt-event-kind"
        />
        {kind === 'extension' ? (
          <DateField label={t('debt.newDue')} value={newDue} onChange={setNewDue} today={today} min={addDays(maxDate(today, s.nextDue?.dueOn ?? today), 1)} shortcuts error={error ? t(error) : null} testID="debt-event-due" />
        ) : (
          <>
            <AmountField label={t('goal.amount')} value={text} onChangeText={setText} currency={debt.currency} error={error} testID="debt-event-amount" />
            <DateField label={t('goal.date')} value={date} onChange={(d) => setDate(d ?? today)} today={today} min={debt.createdOn} max={today} testID="debt-event-date" />
          </>
        )}
        {kind === 'payment' ? (
          <WalletChoice
            title={lent ? t('debt.form.toWallet') : t('debt.form.fromWallet')}
            wallets={usable}
            value={walletId}
            onChange={setWalletId}
            none={{ label: t('debt.form.noWallet'), detail: t('debt.form.noWalletDetail') }}
            testID="debt-event-wallet"
          />
        ) : null}
        {action.error ? <Banner tone="bad" message={t(action.error)} testID="debt-event-error" /> : null}
        <Button label={t('common.save')} onPress={save} loading={action.busy !== null} disabled={action.busy !== null} testID="debt-event-save" />
      </View>
    </Section>
  );
}

function Detail({ debt, wallets, onDeleted }: { debt: DebtRecord; wallets: Wallet[]; onDeleted: () => void }) {
  const { space, color, radius } = useTheme();
  const { client } = useFinance();
  const { profile } = useAccount();
  const action = useAction();
  const today = todayIn(profile.timezone);
  const s = summarizeDebt(debt, today);
  const m = (x: number) => money(x, debt.currency);
  const confirm = (title: MessageKey, body: MessageKey, label: MessageKey, run: () => void) =>
    Alert.alert(t(title), t(body), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t(label), style: 'destructive', onPress: run },
    ]);

  return (
    <>
      <Stack.Screen options={{ title: debt.person }} />
      <View style={{ backgroundColor: color.bg.surface, borderRadius: radius.card, padding: space[5], gap: space[2] }} testID="debt-summary">
        <Badge label={t(`debt.status.${s.status}`)} tone={DEBT_TONE[s.status]} testID="debt-status" />
        <ThemedText variant="label" tone="secondary">
          {debt.direction === 'lent' ? t('debt.owesYou', { name: debt.person }) : t('debt.youOwe', { name: debt.person })}
        </ThemedText>
        <ThemedText variant="heading" testID="debt-outstanding">
          {m(s.outstanding)}
        </ThemedText>
        <ProgressBar value={s.paid + s.forgiven} max={debt.principal} label={t('debt.progress')} />
        <ThemedText variant="caption" tone="secondary">
          {t('goals.ofPlan', { done: m(s.paid + s.forgiven), planned: m(debt.principal) })}
        </ThemedText>
        {s.overdueDays > 0 ? <ThemedText tone="danger">{t('debt.overdueDays', { n: s.overdueDays })}</ThemedText> : null}
      </View>

      <RowList>
        <Row label={t('debt.form.createdOn')} value={formatDate(debt.createdOn, today)} />
        <Row label={t('debt.form.dueOn')} value={s.effectiveDueOn ? formatDate(s.effectiveDueOn, today) : t('date.none')} divider testID="debt-due" />
        {debt.note ? <Row label={t('add.note')} detail={debt.note} divider /> : null}
      </RowList>

      {s.installments ? (
        <Section title={t('debt.form.installments')}>
          <RowList>
            {s.installments.map((i, n) => (
              <Row
                key={i.dueOn}
                label={t('installments.nth', { i: n + 1, n: s.installments!.length })}
                detail={`${formatDate(i.dueOn, today)} · ${t(`debt.status.${i.remaining === 0 ? 'settled' : i.overdue ? 'overdue' : 'open'}`)}`}
                value={m(i.amount)}
                divider={n > 0}
              />
            ))}
          </RowList>
        </Section>
      ) : null}

      {s.status !== 'settled' ? <EventForm key={debt.events.length} debt={debt} wallets={wallets} today={today} /> : null}

      <Section title={t('goal.history')}>
        <RowList>
          {debt.events.length === 0 ? <Row label={t('debt.noEvents')} /> : null}
          {debt.events.map((e, i) => (
            <Row
              key={e.id}
              label={t(`debt.event.${e.type}`)}
              detail={formatDate(e.date, today)}
              value={e.type === 'extension' ? formatDate(e.newDueOn, today) : m(e.amount)}
              divider={i > 0}
              onPress={() =>
                confirm('debt.undoTitle', e.transactionId ? 'goal.undoBodyMoved' : 'goal.undoBody', 'goal.undo', () =>
                  void action.run('undo', () => removeDebtEvent(client, e.id), INVALIDATES),
                )
              }
              accessibilityHint={t('goal.undoHint')}
              testID={`debt-event-${e.id}`}
            />
          ))}
        </RowList>
      </Section>
      {action.error ? <Banner tone="bad" message={t(action.error)} testID="debt-error" /> : null}
      <Button
        variant="text"
        label={t('debt.delete')}
        onPress={() => confirm('debt.deleteTitle', 'debt.deleteBody', 'debt.delete', () => void action.run('delete', () => deleteDebt(client, debt.id), INVALIDATES).then((ok) => ok && onDeleted()))}
        loading={action.busy === 'delete'}
        disabled={action.busy !== null}
        testID="debt-delete"
      />
    </>
  );
}

export default function DebtDetail() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const debts = useDebts();
  const wallets = useWallets();
  const state = combine<[DebtData, Wallet[]]>([debts, wallets]);
  const debt = debts.data?.debts.find((d) => d.id === id);
  return (
    <Screen withHeader testID="debt-screen">
      <Loadable state={state} testID="debt">
        {() => (debt ? <Detail debt={debt} wallets={wallets.data!} onDeleted={() => router.back()} /> : <Banner tone="bad" message={t('debt.notFound')} />)}
      </Loadable>
    </Screen>
  );
}
