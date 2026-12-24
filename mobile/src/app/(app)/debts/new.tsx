import { addDays, createInstallmentPlan, type DebtDirection } from '@tempo/financial-engine';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { useAccount } from '../../../auth/AuthProvider';
import { AmountField } from '../../../components/finance/AmountField';
import { DateField } from '../../../components/finance/DateField';
import { Loadable } from '../../../components/finance/Loadable';
import { WalletChoice } from '../../../components/finance/WalletChoice';
import { Banner } from '../../../components/ui/Banner';
import { Button } from '../../../components/ui/Button';
import { Chip, ChipGroup } from '../../../components/ui/Chip';
import { Screen } from '../../../components/ui/Screen';
import { Section } from '../../../components/ui/Section';
import { Segmented } from '../../../components/ui/Segmented';
import { TextField } from '../../../components/ui/TextField';
import { createDebt, type DebtData } from '../../../data/debts';
import type { Wallet } from '../../../data/finance';
import { combine, useAction, useDebts, useWallets } from '../../../data/hooks';
import { newId } from '../../../data/ids';
import { KEYS, LEDGER_KEYS, useFinance } from '../../../data/store';
import { t, type MessageKey } from '../../../i18n';
import { money, parseAmount } from '../../../lib/amount';
import { formatDate, todayIn } from '../../../lib/dates';
import { useTheme } from '../../../theme/ThemeProvider';

const NAME_MAX = 60;
const NOTE_MAX = 200;
const COUNTS = [1, 2, 3, 6, 9, 12] as const;

function DebtForm({ initial, data, wallets, onDone }: { initial: DebtDirection; data: DebtData; wallets: Wallet[]; onDone: () => void }) {
  const { space } = useTheme();
  const { client } = useFinance();
  const { profile } = useAccount();
  const today = todayIn(profile.timezone);
  const action = useAction();
  const [ids] = useState(() => ({ id: newId(), transactionId: newId() }));
  const [direction, setDirection] = useState<DebtDirection>(initial);
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  const [createdOn, setCreatedOn] = useState(today);
  const [dueOn, setDueOn] = useState<string | null>(null);
  const [count, setCount] = useState(1);
  const [walletId, setWalletId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<{ name?: MessageKey; amount?: MessageKey }>({});
  const usable = wallets.filter((w) => w.archivedAt === null && w.kind !== 'credit_card');
  const currency = usable.find((w) => w.id === walletId)?.currency ?? profile.currency;
  const known = data.people.find((p) => p.name.toLocaleLowerCase('tr') === name.trim().toLocaleLowerCase('tr')) ?? null;
  const parsed = parseAmount(text, currency);
  const plan = parsed.ok && dueOn && count > 1 ? createInstallmentPlan(parsed.value, count, dueOn) : [];

  const save = () => {
    const next: typeof errors = {};
    if (!name.trim() || name.trim().length > NAME_MAX) next.name = 'debt.form.personRequired';
    if (!parsed.ok) next.amount = parsed.key;
    setErrors(next);
    if (!parsed.ok || next.name) return;
    void action
      .run(
        'save',
        () =>
          createDebt(client, {
            ...ids,
            personId: known?.id ?? null,
            personName: name,
            direction,
            principal: parsed.value,
            currency,
            createdOn,
            dueOn,
            installments: plan,
            note,
            walletId,
          }),
        [KEYS.debts, ...LEDGER_KEYS],
      )
      .then((ok) => ok && onDone());
  };

  return (
    <View style={{ gap: space[6] }} testID="debt-form">
      <Segmented
        label={t('debts.title')}
        segments={[
          { value: 'lent', label: t('debts.lent') },
          { value: 'borrowed', label: t('debts.borrowed') },
        ]}
        value={direction}
        onChange={setDirection}
        testID="debt-form-direction"
      />
      <TextField label={t('debt.form.person')} value={name} onChangeText={setName} maxLength={NAME_MAX} hint={t('debt.form.personHint')} error={errors.name ? t(errors.name) : null} testID="debt-form-person" />
      {data.people.length > 0 ? (
        <ChipGroup label={t('debt.form.people')}>
          {data.people.slice(0, 8).map((p) => (
            <Chip key={p.id} label={p.name} selected={known?.id === p.id} onPress={() => setName(p.name)} testID={`debt-form-person-${p.id}`} />
          ))}
        </ChipGroup>
      ) : null}
      <AmountField label={t('debt.form.amount')} value={text} onChangeText={setText} currency={currency} error={errors.amount} testID="debt-form-amount" />
      <WalletChoice
        title={direction === 'lent' ? t('debt.form.fromWallet') : t('debt.form.toWallet')}
        wallets={usable}
        value={walletId}
        onChange={setWalletId}
        none={{ label: t('debt.form.noWallet'), detail: t('debt.form.noWalletDetail') }}
        testID="debt-form-wallet"
      />
      <DateField label={t('debt.form.createdOn')} value={createdOn} onChange={(d) => setCreatedOn(d ?? today)} today={today} max={today} min={walletId ? addDays(today, -120) : undefined} testID="debt-form-created" />
      <DateField label={count > 1 ? t('debt.form.firstDue') : t('debt.form.dueOn')} value={dueOn} onChange={setDueOn} today={today} min={createdOn} optional shortcuts testID="debt-form-due" />
      {dueOn ? (
        <Section title={t('debt.form.installments')}>
          <ChipGroup label={t('debt.form.installments')}>
            {COUNTS.map((c) => (
              <Chip key={c} label={c === 1 ? t('installments.single') : t('installments.count', { n: c })} selected={count === c} onPress={() => setCount(c)} testID={`debt-form-count-${c}`} />
            ))}
          </ChipGroup>
          {plan.length > 0 ? <Banner tone="info" message={t('debt.form.plan', { n: plan.length, x: money(plan[0]!.amount, currency), last: formatDate(plan.at(-1)!.dueOn, today) })} testID="debt-form-plan" /> : null}
        </Section>
      ) : null}
      <TextField label={t('add.note')} value={note} onChangeText={setNote} maxLength={NOTE_MAX} testID="debt-form-note" />
      {action.error ? <Banner tone="bad" message={t(action.error)} testID="debt-form-error" /> : null}
      <Button label={t('common.save')} onPress={save} loading={action.busy === 'save'} disabled={action.busy !== null} testID="debt-form-save" />
    </View>
  );
}

export default function DebtNew() {
  const router = useRouter();
  const { direction } = useLocalSearchParams<{ direction?: string }>();
  const debts = useDebts();
  const wallets = useWallets();
  const state = combine<[DebtData, Wallet[]]>([debts, wallets]);
  return (
    <Screen withHeader testID="debt-new-screen">
      <Loadable state={state} testID="debt-new">
        {() => <DebtForm initial={direction === 'borrowed' ? 'borrowed' : 'lent'} data={debts.data!} wallets={wallets.data!} onDone={() => router.back()} />}
      </Loadable>
    </Screen>
  );
}
