import { compareDates, type CurrencyCode, type LocalDate, type Minor } from '@tempo/financial-engine';
import { useMemo, useRef, useState } from 'react';
import { View } from 'react-native';

import { useAccount } from '../../auth/AuthProvider';
import type { PlanOccurrence } from '../../data/cycleInput';
import { createWallet, postDraft, WALLET_KINDS, walletClass, type Category, type WalletKind } from '../../data/finance';
import { useAction, useCycleView } from '../../data/hooks';
import { newId } from '../../data/ids';
import { KEYS, LEDGER_KEYS, useFinance } from '../../data/store';
import { t, type MessageKey } from '../../i18n';
import { parseAmount, money } from '../../lib/amount';
import { formatDayMonth } from '../../lib/dates';
import { useActiveCurrencies } from '../../preferences/useCurrencies';
import { useTheme } from '../../theme/ThemeProvider';
import { ThemedText } from '../ThemedText';
import { Banner } from '../ui/Banner';
import { Button } from '../ui/Button';
import { RadioRow } from '../ui/Controls';
import { PickerSheet } from '../ui/PickerSheet';
import { Row, RowList } from '../ui/RowList';
import { Section } from '../ui/Section';
import { SwitchRow } from '../ui/SwitchRow';
import { TextField } from '../ui/TextField';
import { AmountField } from './AmountField';

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);
const NAME_MAX = 60;

/** Plan oluşumu için varsayılan kategori: planın kendi kategorisi, yoksa türüne uygun sistem kategorisi. */
export function defaultPlanCategory(o: PlanOccurrence, planCategoryId: string | null, categories: readonly Category[]): string | null {
  const active = categories.filter((c) => c.archivedAt === null);
  if (planCategoryId && active.some((c) => c.id === planCategoryId)) return planCategoryId;
  const bySystem = (key: string) => active.find((c) => c.systemKey === key)?.id ?? null;
  if (o.kind === 'income') return bySystem('salary') ?? active.find((c) => c.kind === 'income')?.id ?? null;
  return bySystem('other_expense') ?? active.find((c) => c.kind === 'expense')?.id ?? null;
}

/**
 * Yeni cüzdan formu. Bu dönem tarihi geçmiş ve henüz kaydı olmayan plan oluşumları
 * (kurulumda önce plan, sonra cüzdan girildiğinde) bakiyeye yansımış olarak işaretlenebilir:
 * oluşumlar bu cüzdana bağlı kayıt olarak yazılır, açılış bakiyesi farkı alır ve
 * cüzdanın son bakiyesi kullanıcının yazdığı tutar olur. Böylece ne plan ne nakit iki kez sayılır.
 */
export function WalletForm({ onCreated, testID = 'wallet-form' }: { onCreated: (walletId: string) => void; testID?: string }) {
  const { space } = useTheme();
  const { profile } = useAccount();
  const { client } = useFinance();
  const currencies = useActiveCurrencies();
  const cycle = useCycleView();
  const action = useAction();
  const { invalidate } = useFinance();

  const [kind, setKind] = useState<WalletKind>('bank');
  const [name, setName] = useState(t('wallet.kind.bank'));
  const [nameTouched, setNameTouched] = useState(false);
  const [currency, setCurrency] = useState<CurrencyCode>(profile.currency);
  const [spendable, setSpendable] = useState(true);
  const [balanceText, setBalanceText] = useState('');
  const [limitText, setLimitText] = useState('');
  const [statementDay, setStatementDay] = useState<number | null>(null);
  const [dueDay, setDueDay] = useState<number | null>(null);
  const [picker, setPicker] = useState<'currency' | 'statement' | 'due' | null>(null);
  const [errors, setErrors] = useState<{ name?: MessageKey; balance?: MessageKey; limit?: MessageKey; days?: MessageKey }>({});
  const [excluded, setExcluded] = useState<ReadonlySet<string>>(new Set());
  const [created, setCreated] = useState(false);

  // Kimlikler form açıldığında bir kez üretilir; yeniden denemeler aynı kimlikleri kullanır.
  const ids = useRef({ wallet: newId(), opening: newId(), occurrences: new Map<string, string>() }).current;
  const occurrenceId = (key: string) => {
    let id = ids.occurrences.get(key);
    if (!id) ids.occurrences.set(key, (id = newId()));
    return id;
  };

  const card = kind === 'credit_card';
  const view = cycle.view;
  const today: LocalDate | null = view?.today ?? null;

  const candidates = useMemo(() => {
    if (!view || card || !spendable) return [];
    return view.ctx.occurrences.filter(
      (o) => o.settledBy === null && o.currency === currency && compareDates(o.dueOn, view.today) <= 0,
    );
  }, [view, card, spendable, currency]);
  const checked = candidates.filter((o) => !excluded.has(o.key));

  const parsedBalance = parseAmount(balanceText, currency, { allowNegative: !card, allowZero: true, emptyAsZero: true });
  const netEffect = checked.reduce((sum, o) => sum + (o.kind === 'income' ? o.amount : -o.amount), 0);
  const balance: Minor | null = parsedBalance.ok ? (card ? -parsedBalance.value : parsedBalance.value) : null;
  const opening = balance === null ? null : balance - netEffect;

  const chooseKind = (next: WalletKind) => {
    setKind(next);
    setSpendable(next !== 'savings');
    if (!nameTouched) setName(t(`wallet.kind.${next}`));
  };

  const validate = () => {
    const next: typeof errors = {};
    const trimmed = name.trim();
    if (!trimmed || trimmed.length > NAME_MAX) next.name = 'wallet.form.nameRequired';
    if (!parsedBalance.ok) next.balance = parsedBalance.key;
    if (card && limitText.trim()) {
      const limit = parseAmount(limitText, currency, { allowZero: true });
      if (!limit.ok) next.limit = limit.key;
    }
    if (card && (statementDay === null) !== (dueDay === null)) next.days = 'wallet.form.daysPaired';
    if (opening !== null && !Number.isSafeInteger(opening)) next.balance = 'amount.tooLarge';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = () => {
    if (!validate() || opening === null || !today || !view) return;
    const limit = card && limitText.trim() ? parseAmount(limitText, currency, { allowZero: true }) : null;
    const openingDate = checked.reduce<LocalDate>((min, o) => (compareDates(o.dueOn, min) < 0 ? o.dueOn : min), today);
    void action.run('create', async () => {
      if (!created) {
        await createWallet(
          client,
          {
            id: ids.wallet,
            name,
            kind,
            currency,
            isSpendable: card ? true : spendable,
            creditLimit: limit?.ok ? limit.value : null,
            statementDay: card ? statementDay : null,
            paymentDueDay: card ? dueDay : null,
          },
          opening !== 0 ? { id: ids.opening, amount: opening, date: openingDate } : null,
        );
        setCreated(true);
      }
      for (const o of checked) {
        const plan = o.kind === 'income' ? view.plans.incomes.find((p) => p.id === o.planId) : view.plans.commitments.find((p) => p.id === o.planId);
        const categoryId = defaultPlanCategory(o, plan?.categoryId ?? null, view.categories);
        try {
          await postDraft(client, {
            id: occurrenceId(o.key),
            type: o.kind === 'income' ? 'income' : 'expense',
            amount: o.amount,
            currency,
            date: o.dueOn,
            walletId: ids.wallet,
            categoryId: categoryId ?? undefined,
            plan: o.kind === 'income' ? { incomeSourceId: o.planId, plannedOn: o.scheduledOn } : { commitmentId: o.planId, plannedOn: o.scheduledOn },
          });
        } catch (e) {
          await invalidate([...LEDGER_KEYS, KEYS.plans]);
          throw Object.assign(e instanceof Error ? e : new Error('partial'), { partial: true });
        }
      }
    }, [...LEDGER_KEYS, KEYS.plans]).then((ok) => {
      if (ok) onCreated(ids.wallet);
    });
  };

  const currencyOptions = (currencies.codes ?? [profile.currency]).map((c) => ({ value: c, label: c }));
  const dayOptions = DAYS.map((d) => ({ value: String(d), label: t('wallet.form.dayValue', { day: d }) }));
  const cls = walletClass({ kind, isSpendable: card ? true : spendable });

  return (
    <View style={{ gap: space[6] }} testID={testID}>
      <Section title={t('wallet.form.kind')}>
        <RowList>
          <View accessibilityRole="radiogroup" accessibilityLabel={t('wallet.form.kind')}>
            {WALLET_KINDS.map((k, i) => (
              <RadioRow
                key={k}
                label={t(`wallet.kind.${k}`)}
                selected={kind === k}
                onSelect={() => chooseKind(k)}
                divider={i > 0}
                disabled={created}
                testID={`${testID}-kind-${k}`}
              />
            ))}
          </View>
        </RowList>
      </Section>

      <TextField
        label={t('wallet.form.name')}
        value={name}
        onChangeText={(v) => {
          setName(v);
          setNameTouched(true);
        }}
        maxLength={NAME_MAX}
        error={errors.name ? t(errors.name) : null}
        editable={!created}
        testID={`${testID}-name`}
      />

      <RowList>
        <Row
          label={t('wallet.form.currency')}
          value={currency}
          onPress={created ? undefined : () => setPicker('currency')}
          testID={`${testID}-currency`}
        />
        {!card ? (
          <SwitchRow
            label={t('wallet.form.spendable')}
            detail={t('wallet.form.spendableHint')}
            value={spendable}
            onChange={setSpendable}
            disabled={created}
            divider
            testID={`${testID}-spendable`}
          />
        ) : null}
      </RowList>
      <ThemedText variant="caption" tone="secondary" style={{ marginTop: -space[4], paddingHorizontal: space[2] }}>
        {t(`wallet.class.${cls}.detail`)}
      </ThemedText>
      {currency !== profile.currency ? (
        <Banner tone="info" message={t('wallet.form.currencyForeign', { currency })} testID={`${testID}-foreign`} />
      ) : null}

      <AmountField
        label={card ? t('wallet.form.debt') : t('wallet.form.opening')}
        hint={card ? t('wallet.form.debtHint') : t('wallet.form.openingHint')}
        value={balanceText}
        onChangeText={setBalanceText}
        currency={currency}
        allowNegative={!card}
        error={errors.balance}
        testID={`${testID}-balance`}
      />

      {card ? (
        <>
          <AmountField
            label={`${t('wallet.form.limit')} (${t('common.optional')})`}
            hint={t('wallet.form.limitHint')}
            value={limitText}
            onChangeText={setLimitText}
            currency={currency}
            error={errors.limit}
            testID={`${testID}-limit`}
          />
          <RowList>
            <Row
              label={t('wallet.form.statementDay')}
              value={statementDay ? t('wallet.form.dayValue', { day: statementDay }) : t('common.none')}
              onPress={() => setPicker('statement')}
              testID={`${testID}-statement`}
            />
            <Row
              label={t('wallet.form.dueDay')}
              value={dueDay ? t('wallet.form.dayValue', { day: dueDay }) : t('common.none')}
              onPress={() => setPicker('due')}
              divider
              testID={`${testID}-due`}
            />
          </RowList>
          {errors.days ? <Banner tone="bad" message={t(errors.days)} /> : null}
        </>
      ) : null}

      {candidates.length > 0 ? (
        <Section title={t('wallet.form.reconcile.title')} testID={`${testID}-reconcile`}>
          <ThemedText variant="caption" tone="secondary" style={{ paddingHorizontal: space[2] }}>
            {t('wallet.form.reconcile.body')}
          </ThemedText>
          <RowList>
            {candidates.map((o, i) => (
              <SwitchRow
                key={o.key}
                label={o.name}
                detail={`${formatDayMonth(o.dueOn)} · ${o.kind === 'income' ? '+' : '−'}${money(o.amount, o.currency)}`}
                value={!excluded.has(o.key)}
                onChange={(on) =>
                  setExcluded((prev) => {
                    const next = new Set(prev);
                    if (on) next.delete(o.key);
                    else next.add(o.key);
                    return next;
                  })
                }
                disabled={created}
                divider={i > 0}
                testID={`${testID}-reconcile-${i}`}
              />
            ))}
          </RowList>
          {opening !== null && checked.length > 0 ? (
            <ThemedText variant="caption" tone="secondary" style={{ paddingHorizontal: space[2] }} testID={`${testID}-opening`}>
              {t('wallet.form.reconcile.opening', { amount: money(opening, currency) })}
            </ThemedText>
          ) : null}
        </Section>
      ) : null}

      {action.error ? (
        <Banner tone="bad" message={created ? t('wallet.form.partial') : t(action.error)} testID={`${testID}-error`} />
      ) : null}
      <Button
        label={created ? t('common.retry') : t('wallet.form.create')}
        onPress={submit}
        loading={action.busy === 'create'}
        disabled={!view}
        testID={`${testID}-submit`}
      />

      <PickerSheet
        visible={picker === 'currency'}
        title={t('wallet.form.currency')}
        options={currencyOptions}
        selected={currency}
        onSelect={setCurrency}
        onClose={() => setPicker(null)}
        searchable
        testID={`${testID}-currency-sheet`}
      />
      <PickerSheet
        visible={picker === 'statement' || picker === 'due'}
        title={picker === 'due' ? t('wallet.form.dueDay') : t('wallet.form.statementDay')}
        options={dayOptions}
        selected={String((picker === 'due' ? dueDay : statementDay) ?? '')}
        onSelect={(v) => (picker === 'due' ? setDueDay(Number(v)) : setStatementDay(Number(v)))}
        onClose={() => setPicker(null)}
        testID={`${testID}-day-sheet`}
      />
    </View>
  );
}
