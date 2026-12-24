import { addDays, type CurrencyCode } from '@tempo/financial-engine';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { useAccount } from '../../../auth/AuthProvider';
import { AmountField } from '../../../components/finance/AmountField';
import { DateField } from '../../../components/finance/DateField';
import { Loadable } from '../../../components/finance/Loadable';
import { WalletChoice } from '../../../components/finance/WalletChoice';
import { ThemedText } from '../../../components/ThemedText';
import { Banner } from '../../../components/ui/Banner';
import { Button } from '../../../components/ui/Button';
import { Screen } from '../../../components/ui/Screen';
import { Section } from '../../../components/ui/Section';
import { Segmented } from '../../../components/ui/Segmented';
import { EmptyState } from '../../../components/ui/States';
import { TextField } from '../../../components/ui/TextField';
import type { Wallet } from '../../../data/finance';
import { evaluateGoal } from '../../../data/goalView';
import { combine, useAction, useGoals, useWallets } from '../../../data/hooks';
import { newId } from '../../../data/ids';
import { saveGoal, type SavingsGoal } from '../../../data/planning';
import { KEYS, useFinance } from '../../../data/store';
import { t, type MessageKey } from '../../../i18n';
import { amountInputText, money, parseAmount } from '../../../lib/amount';
import { formatDate, todayIn } from '../../../lib/dates';
import { useTheme } from '../../../theme/ThemeProvider';

const NAME_MAX = 60;

function GoalForm({ existing, wallets, onDone }: { existing: SavingsGoal | null; wallets: Wallet[]; onDone: () => void }) {
  const { space } = useTheme();
  const { client, userId } = useFinance();
  const { profile } = useAccount();
  const today = todayIn(profile.timezone);
  const action = useAction();
  const usable = wallets.filter((w) => (w.archivedAt === null && w.kind !== 'credit_card') || w.id === existing?.walletId);
  const [id] = useState(() => existing?.id ?? newId());
  const [name, setName] = useState(existing?.name ?? '');
  const [walletId, setWalletId] = useState<string | null>(existing?.walletId ?? (usable.find((w) => w.kind === 'savings') ?? usable[0])?.id ?? null);
  const [target, setTarget] = useState(existing ? amountInputText(existing.target, existing.currency) : '');
  const [monthly, setMonthly] = useState(existing?.plannedMonthly ? amountInputText(existing.plannedMonthly, existing.currency) : '');
  const [deadline, setDeadline] = useState(existing?.deadline ?? null);
  const [priority, setPriority] = useState(String(existing?.priority ?? 2));
  const [errors, setErrors] = useState<{ name?: MessageKey; target?: MessageKey; monthly?: MessageKey }>({});
  // Birikimi olan hedef cüzdanını değiştiremez: ayrılan paranın yeri kaybolmasın.
  const locked = existing !== null && existing.saved !== 0;
  const currency: CurrencyCode = usable.find((w) => w.id === walletId)?.currency ?? existing?.currency ?? profile.currency;

  const parsedTarget = parseAmount(target, currency);
  const parsedMonthly = parseAmount(monthly, currency, { emptyAsZero: true, allowZero: true });
  const preview =
    parsedTarget.ok && parsedMonthly.ok
      ? evaluateGoal(
          { id, name, target: parsedTarget.value, currency, deadline, priority: 1, plannedMonthly: parsedMonthly.value || null, walletId, completedAt: null, saved: existing?.saved ?? 0, contributions: [] },
          today,
        )
      : null;

  const save = () => {
    const next: typeof errors = {};
    if (!name.trim() || name.trim().length > NAME_MAX) next.name = 'goal.form.nameRequired';
    if (!parsedTarget.ok) next.target = parsedTarget.key;
    if (!parsedMonthly.ok) next.monthly = parsedMonthly.key;
    setErrors(next);
    if (!parsedTarget.ok || !parsedMonthly.ok || next.name || !walletId) return;
    const input = {
      name,
      target: parsedTarget.value,
      currency,
      deadline,
      priority: Number(priority),
      plannedMonthly: parsedMonthly.value || null,
      walletId,
    };
    void action.run('save', () => saveGoal(client, userId, id, input, existing !== null), [KEYS.goals]).then((ok) => ok && onDone());
  };

  return (
    <View style={{ gap: space[6] }} testID="goal-form">
      <Stack.Screen options={{ title: existing ? t('goal.edit') : t('goals.add') }} />
      <TextField label={t('goal.form.name')} value={name} onChangeText={setName} maxLength={NAME_MAX} placeholder={t('goal.form.namePlaceholder')} error={errors.name ? t(errors.name) : null} testID="goal-form-name" />
      {locked ? (
        <ThemedText tone="secondary">{t('goal.form.walletLocked', { wallet: usable.find((w) => w.id === walletId)?.name ?? '—' })}</ThemedText>
      ) : (
        <WalletChoice title={t('goal.form.wallet')} wallets={usable} value={walletId} onChange={setWalletId} testID="goal-form-wallet" />
      )}
      <AmountField label={t('goal.form.target')} value={target} onChangeText={setTarget} currency={currency} error={errors.target} testID="goal-form-target" />
      <DateField label={t('goal.form.deadline')} value={deadline} onChange={setDeadline} today={today} min={addDays(today, 1)} optional shortcuts testID="goal-form-deadline" />
      <AmountField label={t('goal.form.monthly')} value={monthly} onChangeText={setMonthly} currency={currency} error={errors.monthly} hint={t('goal.form.monthlyHint')} testID="goal-form-monthly" />
      {preview && !preview.requirement.isComplete ? (
        <Banner
          tone={preview.status === 'off_track' ? 'warn' : 'info'}
          message={
            deadline
              ? t('goal.form.required', { x: money(preview.requirement.perMonth, currency) })
              : preview.projectedCompletion
                ? t('goal.eta', { date: formatDate(preview.projectedCompletion, today) })
                : t('goal.form.noPlan')
          }
          testID="goal-form-preview"
        />
      ) : null}
      <Section title={t('goal.form.priority')}>
        <Segmented
          label={t('goal.form.priority')}
          segments={[
            { value: '1', label: t('goal.priority.1') },
            { value: '2', label: t('goal.priority.2') },
            { value: '3', label: t('goal.priority.3') },
          ]}
          value={['1', '2', '3'].includes(priority) ? priority : '3'}
          onChange={setPriority}
          testID="goal-form-priority"
        />
      </Section>
      {action.error ? <Banner tone="bad" message={t(action.error)} testID="goal-form-error" /> : null}
      <Button label={t('common.save')} onPress={save} loading={action.busy === 'save'} disabled={action.busy !== null} testID="goal-form-save" />
    </View>
  );
}

export default function GoalEdit() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const goals = useGoals();
  const wallets = useWallets();
  const state = combine<[SavingsGoal[], Wallet[]]>([goals, wallets]);
  return (
    <Screen withHeader testID="goal-edit-screen">
      <Loadable state={state} testID="goal-edit">
        {() => {
          const existing = id ? (goals.data?.find((g) => g.id === id) ?? null) : null;
          if (id && !existing) return <Banner tone="bad" message={t('goal.notFound')} />;
          if (!wallets.data?.some((w) => w.archivedAt === null && w.kind !== 'credit_card')) {
            return (
              <EmptyState icon="wallet" title={t('goal.needsWallet.title')} body={t('goal.needsWallet.body')} testID="goal-needs-wallet">
                <Button label={t('add.addWallet')} onPress={() => router.replace('/wallets/new')} testID="goal-add-wallet" />
              </EmptyState>
            );
          }
          return <GoalForm key={existing?.id ?? 'new'} existing={existing} wallets={wallets.data} onDone={() => router.back()} />;
        }}
      </Loadable>
    </Screen>
  );
}
