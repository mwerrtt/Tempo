import { convert, EngineError, type CurrencyCode } from '@tempo/financial-engine';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { useAccount } from '../../../../auth/AuthProvider';
import { AmountField } from '../../../../components/finance/AmountField';
import { DateField } from '../../../../components/finance/DateField';
import { Loadable } from '../../../../components/finance/Loadable';
import { ThemedText } from '../../../../components/ThemedText';
import { Banner } from '../../../../components/ui/Banner';
import { Button } from '../../../../components/ui/Button';
import { Chip, ChipGroup } from '../../../../components/ui/Chip';
import { PickerSheet } from '../../../../components/ui/PickerSheet';
import { Row, RowList } from '../../../../components/ui/RowList';
import { Screen } from '../../../../components/ui/Screen';
import { Section } from '../../../../components/ui/Section';
import { SwitchRow } from '../../../../components/ui/SwitchRow';
import { TextField } from '../../../../components/ui/TextField';
import { buildSplit, type SplitMethod } from '../../../../data/groupExpenseForm';
import { activeMembers, memberName, saveExpense, type GroupDetail, type GroupExpenseRow } from '../../../../data/groups';
import { useAction, useGroup } from '../../../../data/hooks';
import { newId } from '../../../../data/ids';
import { KEYS, useFinance } from '../../../../data/store';
import { t, type MessageKey } from '../../../../i18n';
import { amountInputText, money, parseAmount, parseRate, rateInputText } from '../../../../lib/amount';
import { todayIn } from '../../../../lib/dates';
import { useActiveCurrencies } from '../../../../preferences/useCurrencies';
import { useTheme } from '../../../../theme/ThemeProvider';

const METHODS: readonly SplitMethod[] = ['equal', 'exact', 'percent', 'shares'];
const TEXT_MAX = 120;

function initialValues(e: GroupExpenseRow | null): Record<string, string> {
  if (!e || e.splitMethod === 'equal') return {};
  return Object.fromEntries(
    e.shares.map((s) => [
      s.memberId,
      e.splitMethod === 'exact' ? amountInputText(s.amount, e.currency) : e.splitMethod === 'percent' ? String((s.weight ?? 0) / 100).replace('.', ',') : String(s.weight ?? 1),
    ]),
  );
}

function ExpenseForm({ group, existing, onDone }: { group: GroupDetail; existing: GroupExpenseRow | null; onDone: () => void }) {
  const { space } = useTheme();
  const { client } = useFinance();
  const { profile } = useAccount();
  const currencies = useActiveCurrencies();
  const action = useAction();
  const today = todayIn(profile.timezone);
  const order = group.members.map((m) => m.id);
  // Gruptan ayrılan üye yalnızca zaten bu giderdeyse seçilebilir kalır.
  const involved = new Set([...(existing?.payers ?? []), ...(existing?.shares ?? [])].map((x) => x.memberId));
  const members = group.members.filter((m) => m.leftAt === null || involved.has(m.id));

  const [id] = useState(() => existing?.id ?? newId());
  const [description, setDescription] = useState(existing?.description ?? '');
  const [text, setText] = useState(existing ? amountInputText(existing.total, existing.currency) : '');
  const [currency, setCurrency] = useState<CurrencyCode>(existing?.currency ?? group.currency);
  const [rateText, setRateText] = useState(existing?.rateToGroup ? rateInputText(existing.rateToGroup) : '');
  const [date, setDate] = useState(existing?.occurredOn ?? today);
  const [payers, setPayers] = useState<string[]>(existing ? existing.payers.map((p) => p.memberId) : group.myMemberId ? [group.myMemberId] : []);
  const [payerText, setPayerText] = useState<Record<string, string>>(
    existing && existing.payers.length > 1 ? Object.fromEntries(existing.payers.map((p) => [p.memberId, amountInputText(p.amount, existing.currency)])) : {},
  );
  const [method, setMethod] = useState<SplitMethod>(existing?.splitMethod ?? 'equal');
  const [included, setIncluded] = useState<ReadonlySet<string>>(new Set(existing ? existing.shares.map((s) => s.memberId) : activeMembers(group).map((m) => m.id)));
  const [values, setValues] = useState<Record<string, string>>(() => initialValues(existing));
  const [picker, setPicker] = useState(false);
  const [errors, setErrors] = useState<{ description?: MessageKey; amount?: MessageKey; rate?: MessageKey; payers?: MessageKey }>({});
  const [tried, setTried] = useState(false);

  const total = parseAmount(text, currency);
  const foreign = currency !== group.currency;
  const rate = foreign ? parseRate(rateText) : null;
  const split = total.ok ? buildSplit(method, total.value, currency, included, values, order) : null;
  let converted: number | null = null;
  if (total.ok && rate) {
    try {
      converted = convert(total.value, currency, group.currency, rate);
    } catch (e) {
      if (!(e instanceof EngineError)) throw e;
    }
  }

  const save = () => {
    setTried(true);
    const next: typeof errors = {};
    if (!description.trim()) next.description = 'expense.descriptionRequired';
    if (!total.ok) next.amount = total.key;
    if (foreign && converted === null) next.rate = 'expense.rateInvalid';
    if (payers.length === 0) next.payers = 'expense.noPayer';
    const paid: Record<string, number> = {};
    if (total.ok && payers.length === 1) paid[payers[0]!] = total.value;
    if (total.ok && payers.length > 1) {
      for (const p of payers) {
        const a = parseAmount(payerText[p] ?? '', currency);
        if (a.ok) paid[p] = a.value;
        else next.payers = a.key;
      }
      if (!next.payers && Object.values(paid).reduce((a, b) => a + b, 0) !== total.value) next.payers = 'expense.payersMismatch';
    }
    setErrors(next);
    if (!total.ok || Object.keys(next).length > 0 || !split?.ok) return;
    void action
      .run(
        'save',
        () =>
          saveExpense(
            client,
            group.id,
            { id, description, occurredOn: date, total: total.value, currency, payers: paid, split: split.split, ...(rate ? { rateToGroupCurrency: rate } : {}) },
            existing?.version ?? null,
          ),
        [KEYS.group, KEYS.groups],
      )
      .then((ok) => ok && onDone());
  };

  const toggle = (m: string) => {
    const next = new Set(included);
    if (next.has(m)) next.delete(m);
    else next.add(m);
    setIncluded(next);
  };

  return (
    <View style={{ gap: space[6] }} testID="expense-form">
      <Stack.Screen options={{ title: existing ? t('expense.edit') : t('group.addExpense') }} />
      <TextField label={t('expense.description')} value={description} onChangeText={setDescription} maxLength={TEXT_MAX} placeholder={t('expense.placeholder')} error={errors.description ? t(errors.description) : null} testID="expense-description" />
      <AmountField label={t('goal.amount')} value={text} onChangeText={setText} currency={currency} error={errors.amount} testID="expense-amount" />
      <RowList>
        <Row label={t('expense.currency')} value={currency} onPress={() => setPicker(true)} testID="expense-currency" />
      </RowList>
      {foreign ? (
        <TextField
          label={t('expense.rate', { from: currency, to: group.currency })}
          value={rateText}
          onChangeText={setRateText}
          keyboardType="decimal-pad"
          hint={converted !== null ? t('expense.converted', { x: money(converted, group.currency) }) : t('expense.rateHint')}
          error={errors.rate ? t(errors.rate) : null}
          testID="expense-rate"
        />
      ) : null}
      <DateField label={t('goal.date')} value={date} onChange={(d) => setDate(d ?? today)} today={today} max={today} testID="expense-date" />

      <Section title={t('expense.paidBy')}>
        <View style={{ gap: space[3] }}>
          <ChipGroup label={t('expense.paidBy')} role="none">
            {members.map((m) => (
              <Chip
                key={m.id}
                role="checkbox"
                label={m.name}
                selected={payers.includes(m.id)}
                onPress={() => setPayers(payers.includes(m.id) ? payers.filter((p) => p !== m.id) : [...payers, m.id])}
                testID={`expense-payer-${m.id}`}
              />
            ))}
          </ChipGroup>
          {payers.length > 1
            ? payers.map((p) => (
                <AmountField key={p} label={t('expense.paidAmount', { name: memberName(group, p) })} value={payerText[p] ?? ''} onChangeText={(v) => setPayerText({ ...payerText, [p]: v })} currency={currency} testID={`expense-paid-${p}`} />
              ))
            : null}
          {errors.payers ? <Banner tone="bad" message={t(errors.payers)} testID="expense-payers-error" /> : null}
        </View>
      </Section>

      <Section title={t('expense.split')}>
        <View style={{ gap: space[3] }}>
          <ChipGroup label={t('expense.split')}>
            {METHODS.map((x) => (
              <Chip
                key={x}
                label={t(`expense.split.${x}`)}
                selected={method === x}
                onPress={() => {
                  setMethod(x);
                  setValues({});
                }}
                testID={`expense-split-${x}`}
              />
            ))}
          </ChipGroup>
          <RowList>
            {members.map((m, i) => {
              const share = split?.ok ? split.shares.get(m.id) : undefined;
              return (
                <SwitchRow
                  key={m.id}
                  label={m.name}
                  detail={included.has(m.id) ? (share !== undefined ? t('expense.share', { x: money(share, currency) }) : undefined) : t('expense.excluded')}
                  value={included.has(m.id)}
                  onChange={() => toggle(m.id)}
                  divider={i > 0}
                  testID={`expense-member-${m.id}`}
                />
              );
            })}
          </RowList>
          {method !== 'equal'
            ? members
                .filter((m) => included.has(m.id))
                .map((m) => {
                  const common = { value: values[m.id] ?? '', onChangeText: (v: string) => setValues({ ...values, [m.id]: v }), testID: `expense-value-${m.id}` };
                  return method === 'exact' ? (
                    <AmountField key={m.id} label={m.name} currency={currency} {...common} />
                  ) : (
                    <TextField
                      key={m.id}
                      label={method === 'percent' ? t('expense.percentOf', { name: m.name }) : t('expense.weightOf', { name: m.name })}
                      keyboardType={method === 'percent' ? 'decimal-pad' : 'number-pad'}
                      placeholder={method === 'percent' ? '0' : '1'}
                      {...common}
                    />
                  );
                })
            : null}
          {split && !split.ok ? <Banner tone={tried ? 'bad' : 'info'} message={t(split.key)} testID="expense-split-error" /> : null}
        </View>
      </Section>
      {method === 'equal' && split?.ok ? (
        <ThemedText variant="caption" tone="secondary">
          {t('expense.roundingNote')}
        </ThemedText>
      ) : null}

      {action.error ? <Banner tone="bad" message={t(action.error)} testID="expense-error" /> : null}
      <Button label={t('common.save')} onPress={save} loading={action.busy !== null} disabled={action.busy !== null} testID="expense-save" />
      <PickerSheet
        visible={picker}
        title={t('expense.currency')}
        options={(currencies.codes ?? [group.currency]).map((c) => ({ value: c, label: c }))}
        selected={currency}
        onSelect={setCurrency}
        onClose={() => setPicker(false)}
        searchable
        testID="expense-currency-sheet"
      />
    </View>
  );
}

export default function ExpenseEdit() {
  const router = useRouter();
  const { id, expense } = useLocalSearchParams<{ id: string; expense?: string }>();
  const group = useGroup(id);
  return (
    <Screen withHeader testID="expense-screen">
      <Loadable state={group} testID="expense">
        {() => {
          const existing = expense ? (group.data?.expenses.find((e) => e.id === expense) ?? null) : null;
          if (!group.data || (expense && !existing)) return <Banner tone="bad" message={t('expense.notFound')} />;
          return <ExpenseForm key={existing ? `${existing.id}:${existing.version}` : 'new'} group={group.data} existing={existing} onDone={() => router.back()} />;
        }}
      </Loadable>
    </Screen>
  );
}

