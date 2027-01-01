import { addDays, compareDates, occurrenceDetails, type CurrencyCode, type RecurrenceRule } from '@tempo/financial-engine';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { useAccount } from '../../auth/AuthProvider';
import { cycleRange } from '../../data/cycleInput';
import { endPlan, saveCommitment, saveIncomeSource, type Category, type Commitment, type IncomeSource } from '../../data/finance';
import { categoryLabel, useAction, useCategories, useWallets } from '../../data/hooks';
import { KEYS, useFinance } from '../../data/store';
import { t, type MessageKey } from '../../i18n';
import { amountInputText, parseAmount } from '../../lib/amount';
import { formatDayMonth, todayIn } from '../../lib/dates';
import { useActiveCurrencies } from '../../preferences/useCurrencies';
import { useTheme } from '../../theme/ThemeProvider';
import { ThemedText } from '../ThemedText';
import { Banner } from '../ui/Banner';
import { Button } from '../ui/Button';
import { Chip, ChipGroup } from '../ui/Chip';
import { DayPicker, RadioRow } from '../ui/Controls';
import { PickerSheet } from '../ui/PickerSheet';
import { Row, RowList } from '../ui/RowList';
import { Section } from '../ui/Section';
import { TextField } from '../ui/TextField';
import { categoryIcon } from './categoryIcon';
import { AmountField } from './AmountField';

export const COMMITMENT_KINDS = ['rent', 'dues', 'bill', 'subscription', 'loan', 'installment', 'insurance', 'other'] as const;
type CommitmentKind = (typeof COMMITMENT_KINDS)[number];

const KIND_CATEGORY: Partial<Record<CommitmentKind, string>> = { rent: 'rent', dues: 'dues', subscription: 'subscriptions' };
const NAME_MAX = 60;
/** Hatırlatma: kapalı, aynı gün ya da birkaç gün önce (sunucu sınırı 0–14). */
const REMINDER_CHOICES = [null, 0, 1, 3, 7] as const;

type Props =
  | { kind: 'income'; existing?: IncomeSource; onSaved: () => void; testID?: string }
  | { kind: 'commitment'; existing?: Commitment; onSaved: () => void; testID?: string };

function categoryFor(kind: 'income' | 'commitment', commitmentKind: CommitmentKind, categories: readonly Category[]): string | null {
  const active = categories.filter((c) => c.archivedAt === null);
  const key = kind === 'income' ? 'salary' : (KIND_CATEGORY[commitmentKind] ?? 'other_expense');
  return active.find((c) => c.systemKey === key)?.id ?? null;
}

/**
 * Gelir planı ya da sabit gider formu. Plan bir beklentidir; para yatırmaz.
 * Yeni planın kuralı içinde bulunulan dönemin başından başlar. Bu dönemin tarihi
 * geçmişse ve cüzdan zaten varsa kullanıcı "henüz gerçekleşmedi" ya da
 * "bakiyeme yansıdı" der; ikincisinde plan bir sonraki tarihten başlar ve
 * bakiyedeki tutar ikinci kez sayılmaz. Gün değişikliği düzenlemede yapılmaz:
 * geçmiş bağlar bozulmasın diye plan sonlandırılıp yenisi eklenir.
 */
export function PlanForm(props: Props) {
  const { kind, onSaved, testID = 'plan-form' } = props;
  const { space } = useTheme();
  const { profile, cycle } = useAccount();
  const { client, userId } = useFinance();
  const categories = useCategories();
  const wallets = useWallets();
  const currencies = useActiveCurrencies();
  const action = useAction();

  const existing = props.existing;
  const existingRule = existing?.recurrence ?? null;
  const [name, setName] = useState(existing?.name ?? (kind === 'income' ? t('plan.form.incomeDefault') : ''));
  const [commitmentKind, setCommitmentKind] = useState<CommitmentKind>(
    kind === 'commitment' && props.existing ? (props.existing.kind as CommitmentKind) : 'rent',
  );
  const [amountText, setAmountText] = useState(existing ? amountInputText(existing.amount, existing.currency) : '');
  const [currency, setCurrency] = useState<CurrencyCode>(existing?.currency ?? profile.currency);
  const [day, setDay] = useState<number | null>(
    typeof existingRule?.dayOfMonth === 'number' ? existingRule.dayOfMonth : kind === 'income' ? (cycle?.payday ?? null) : null,
  );
  const [certainty, setCertainty] = useState<'confirmed' | 'estimated'>(kind === 'income' && props.existing ? props.existing.certainty : 'confirmed');
  const [categoryId, setCategoryId] = useState<string | null>(existing?.categoryId ?? null);
  const [reminderDays, setReminderDays] = useState<number | null>(kind === 'commitment' && props.existing ? props.existing.reminderDays : null);
  const [thisCycleDone, setThisCycleDone] = useState(false);
  const [picker, setPicker] = useState(false);
  const [errors, setErrors] = useState<{ name?: MessageKey; amount?: MessageKey; day?: boolean; category?: boolean }>({});

  const today = todayIn(profile.timezone);
  const range = cycle ? cycleRange(cycle, today) : null;
  const allCategories = categories.data ?? [];
  const pool = allCategories.filter((c) => c.archivedAt === null && c.kind === (kind === 'income' ? 'income' : 'expense'));
  const effectiveCategory = categoryId ?? categoryFor(kind, commitmentKind, allCategories);
  const hasWallets = (wallets.data ?? []).some((w) => w.archivedAt === null);

  // Bu dönemdeki oluşum (yalnızca yeni planda ve cüzdan varken sorulur).
  const occurrenceThisCycle =
    !existing && range && day
      ? occurrenceDetails({ freq: 'monthly', start: range.cycle.start, dayOfMonth: day }, range.cycle.start, range.cycle.end)[0] ?? null
      : null;
  const askThisCycle = hasWallets && occurrenceThisCycle !== null && compareDates(occurrenceThisCycle.dueOn, today) <= 0;

  const save = () => {
    const next: typeof errors = {};
    if (!name.trim() || name.trim().length > NAME_MAX) next.name = 'wallet.form.nameRequired';
    const amount = parseAmount(amountText, currency);
    if (!amount.ok) next.amount = amount.key;
    if (!day) next.day = true;
    if (!effectiveCategory) next.category = true;
    setErrors(next);
    if (Object.keys(next).length || !amount.ok || !day || !range) return;

    let recurrence: RecurrenceRule;
    if (existingRule) recurrence = existingRule;
    else {
      const start = askThisCycle && thisCycleDone && occurrenceThisCycle ? addDays(occurrenceThisCycle.scheduledOn, 1) : range.cycle.start;
      recurrence = { freq: 'monthly', start, dayOfMonth: day };
    }
    const base = { name, amount: amount.value, currency, recurrence, walletId: existing?.walletId ?? null, categoryId: effectiveCategory };
    void action
      .run(
        'save',
        () =>
          kind === 'income'
            ? saveIncomeSource(client, userId, { ...base, certainty }, existing?.id)
            : saveCommitment(client, userId, { ...base, kind: commitmentKind, reminderDays }, existing?.id),
        [KEYS.plans],
      )
      .then((ok) => ok && onSaved());
  };

  const confirmEnd = () =>
    Alert.alert(t('plan.form.endTitle'), t('plan.form.endBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('plan.form.end'),
        style: 'destructive',
        onPress: () => {
          if (!existing) return;
          void action
            .run('end', () => endPlan(client, kind === 'income' ? 'income_sources' : 'commitments', existing.id), [KEYS.plans])
            .then((ok) => ok && onSaved());
        },
      },
    ]);

  return (
    <View style={{ gap: space[6] }} testID={testID}>
      <TextField
        label={t('plan.form.name')}
        value={name}
        onChangeText={setName}
        maxLength={NAME_MAX}
        error={errors.name ? t(errors.name) : null}
        testID={`${testID}-name`}
      />

      {kind === 'commitment' ? (
        <Section title={t('plan.form.kind')}>
          <ChipGroup label={t('plan.form.kind')}>
            {COMMITMENT_KINDS.map((k) => (
              <Chip
                key={k}
                label={t(`commitment.kind.${k}`)}
                selected={commitmentKind === k}
                onPress={() => {
                  setCommitmentKind(k);
                  if (!name.trim() || COMMITMENT_KINDS.some((x) => t(`commitment.kind.${x}`) === name)) setName(t(`commitment.kind.${k}`));
                }}
                testID={`${testID}-kind-${k}`}
              />
            ))}
          </ChipGroup>
        </Section>
      ) : null}

      <AmountField
        label={t('plan.form.amount')}
        value={amountText}
        onChangeText={setAmountText}
        currency={currency}
        error={errors.amount}
        testID={`${testID}-amount`}
      />
      <RowList>
        <Row label={t('plan.form.currency')} value={currency} onPress={() => setPicker(true)} testID={`${testID}-currency`} />
      </RowList>

      <Section title={t('plan.form.day')}>
        {existing ? (
          <ThemedText tone="secondary" testID={`${testID}-day-locked`}>
            {day ? t('plans.monthly', { day }) : '—'}
          </ThemedText>
        ) : (
          <DayPicker value={day} onChange={setDay} label={t('plan.form.day')} testIDPrefix={`${testID}-day`} />
        )}
        {errors.day ? <Banner tone="bad" message={t('plan.form.dayRequired')} testID={`${testID}-day-error`} /> : null}
      </Section>

      {askThisCycle && occurrenceThisCycle ? (
        <Section title={t('plan.form.thisCycle', { date: formatDayMonth(occurrenceThisCycle.dueOn) })} testID={`${testID}-this-cycle`}>
          <RowList>
            <View accessibilityRole="radiogroup">
              <RadioRow
                label={t('plan.form.thisCycle.pending')}
                detail={t('plan.form.thisCycle.pendingDetail')}
                selected={!thisCycleDone}
                onSelect={() => setThisCycleDone(false)}
                testID={`${testID}-this-cycle-pending`}
              />
              <RadioRow
                label={t('plan.form.thisCycle.done')}
                detail={t('plan.form.thisCycle.doneDetail')}
                selected={thisCycleDone}
                onSelect={() => setThisCycleDone(true)}
                divider
                testID={`${testID}-this-cycle-done`}
              />
            </View>
          </RowList>
        </Section>
      ) : null}

      {kind === 'income' ? (
        <Section title={t('plan.form.certainty')}>
          <RowList>
            <View accessibilityRole="radiogroup">
              <RadioRow
                label={t('plan.form.confirmed')}
                detail={t('plan.form.confirmedDetail')}
                selected={certainty === 'confirmed'}
                onSelect={() => setCertainty('confirmed')}
                testID={`${testID}-confirmed`}
              />
              <RadioRow
                label={t('plan.form.estimated')}
                detail={t('plan.form.estimatedDetail')}
                selected={certainty === 'estimated'}
                onSelect={() => setCertainty('estimated')}
                divider
                testID={`${testID}-estimated`}
              />
            </View>
          </RowList>
        </Section>
      ) : null}

      <Section title={t('plan.form.category')}>
        <ChipGroup label={t('plan.form.category')}>
          {pool.map((c) => (
            <Chip
              key={c.id}
              label={categoryLabel(c)}
              icon={categoryIcon(c)}
              selected={effectiveCategory === c.id}
              onPress={() => setCategoryId(c.id)}
              testID={`${testID}-category-${c.systemKey ?? c.id}`}
            />
          ))}
        </ChipGroup>
      </Section>

      {kind === 'commitment' ? (
        <Section title={t('plan.form.reminder')}>
          <ChipGroup label={t('plan.form.reminder')}>
            {REMINDER_CHOICES.map((d) => (
              <Chip
                key={d ?? 'none'}
                label={d === null ? t('plan.form.reminder.none') : d === 0 ? t('plan.form.reminder.sameDay') : t('plan.form.reminder.days', { n: d })}
                selected={reminderDays === d}
                onPress={() => setReminderDays(d)}
                testID={`${testID}-reminder-${d ?? 'none'}`}
              />
            ))}
          </ChipGroup>
          <ThemedText variant="caption" tone="secondary">
            {t('plan.form.reminder.note')}
          </ThemedText>
        </Section>
      ) : null}

      {action.error ? <Banner tone="bad" message={t(action.error)} testID={`${testID}-error`} /> : null}
      <Button label={t('common.save')} onPress={save} loading={action.busy === 'save'} disabled={action.busy !== null} testID={`${testID}-save`} />
      {existing ? (
        <Button
          variant="text"
          label={t('plan.form.end')}
          onPress={confirmEnd}
          loading={action.busy === 'end'}
          disabled={action.busy !== null}
          testID={`${testID}-end`}
        />
      ) : null}

      <PickerSheet
        visible={picker}
        title={t('plan.form.currency')}
        options={(currencies.codes ?? [profile.currency]).map((c) => ({ value: c, label: c }))}
        selected={currency}
        onSelect={setCurrency}
        onClose={() => setPicker(false)}
        searchable
        testID={`${testID}-currency-sheet`}
      />
    </View>
  );
}
