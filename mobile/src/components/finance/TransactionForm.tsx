import {
  addDays,
  allocateEvenly,
  compareDates,
  convertWithSnapshot,
  simulatePurchase,
  type CurrencyCode,
  type LocalDate,
  type Minor,
} from '@tempo/financial-engine';
import { useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { firstInstallmentDue, INSTALLMENT_COUNTS } from '../../data/cardInstallments';
import type { PlanOccurrence } from '../../data/cycleInput';
import {
  correctTransaction,
  postDraft,
  walletClass,
  type Category,
  type DraftType,
  type FxBooking,
  type LedgerRow,
  type TransactionDraft,
} from '../../data/finance';
import { categoryLabel, useAction, type CycleView } from '../../data/hooks';
import { newId } from '../../data/ids';
import { KEYS, LEDGER_KEYS, useFinance } from '../../data/store';
import { t, type MessageKey } from '../../i18n';
import { money, parseAmount, parseRate, rateInputText } from '../../lib/amount';
import { formatDayMonth, formatWeekdayDate } from '../../lib/dates';
import { useTheme } from '../../theme/ThemeProvider';
import { ThemedText } from '../ThemedText';
import { Banner } from '../ui/Banner';
import { Button } from '../ui/Button';
import { Chip, ChipGroup } from '../ui/Chip';
import { PickerSheet } from '../ui/PickerSheet';
import { RowList } from '../ui/RowList';
import { Section } from '../ui/Section';
import { Segmented } from '../ui/Segmented';
import { SwitchRow } from '../ui/SwitchRow';
import { TextField } from '../ui/TextField';
import { DateField } from './DateField';
import { Keypad, keypadText } from './Keypad';
import { defaultPlanCategory } from './WalletForm';

const NOTE_MAX = 200;
const QUICK_CATEGORIES = 7;
const DATE_CHOICES = 120;
const TYPES: readonly DraftType[] = ['expense', 'income', 'transfer', 'refund'];
/** Hızlı eklemenin düzenleyebildiği kayıt türleri. */
export const EDITABLE_KINDS: ReadonlySet<string> = new Set(['expense', 'income', 'transfer', 'refund']);

interface PlanLink {
  key: string;
  incomeSourceId?: string;
  commitmentId?: string;
  plannedOn: LocalDate;
  label: string;
}

const planLinkOf = (o: PlanOccurrence): PlanLink => ({
  key: o.key,
  ...(o.kind === 'income' ? { incomeSourceId: o.planId } : { commitmentId: o.planId }),
  plannedOn: o.scheduledOn,
  label: t('add.plan.item', { name: o.name, date: formatDayMonth(o.dueOn), amount: money(o.amount, o.currency) }),
});

interface Initial {
  type: DraftType;
  amountText: string;
  walletId: string | null;
  toWalletId: string | null;
  categoryId: string | null;
  date: LocalDate;
  note: string;
  plan: PlanLink | null;
  unplannedEssential: boolean;
  rateText: string;
  rateLabel: string;
  installments: number;
  firstDueOn: LocalDate | null;
}

function walletOf(row: LedgerRow, sign: 1 | -1 | 0): string | null {
  const e = row.entries.find((x) => x.account.type === 'wallet' && (sign === 0 || Math.sign(x.amount) === sign));
  return e?.account.type === 'wallet' ? e.account.id : null;
}

/** Düzenlenen kayıttan, plan bağlantısından ya da boş formdan başlangıç durumu. */
function initialState(view: CycleView, original: LedgerRow | null, occurrence: PlanOccurrence | null, preset: { type?: DraftType; walletId?: string }): Initial {
  const active = view.wallets.filter((w) => w.archivedAt === null);
  const preferred =
    active.find((w) => w.id === preset.walletId) ??
    active.find((w) => w.currency === view.currency && walletClass(w) === 'spendable') ??
    active[0] ??
    null;
  const base: Initial = {
    type: preset.type ?? 'expense',
    amountText: '',
    walletId: preferred?.id ?? null,
    toWalletId: null,
    categoryId: null,
    date: view.today,
    note: '',
    plan: null,
    unplannedEssential: false,
    rateText: '',
    rateLabel: '',
    installments: 1,
    firstDueOn: null,
  };
  if (original && EDITABLE_KINDS.has(original.kind)) {
    const type = original.kind as DraftType;
    const fromId = type === 'transfer' ? walletOf(original, -1) : walletOf(original, 0);
    const walletEntry = original.entries.find((e) => e.account.type === 'wallet' && e.account.id === fromId);
    const currency = walletEntry?.currency ?? view.currency;
    const amount = Math.abs(walletEntry?.amount ?? 0);
    const category = original.entries.map((e) => e.account).find((a) => a.type === 'category');
    const planId = original.incomeSourceId ?? original.commitmentId;
    return {
      ...base,
      type,
      amountText: keypadText(amount, currency),
      walletId: fromId,
      toWalletId: type === 'transfer' ? walletOf(original, 1) : null,
      categoryId: category?.type === 'category' ? category.id : null,
      date: original.occurredOn,
      note: original.description ?? '',
      plan:
        planId && original.plannedOn
          ? {
              key: `${planId}:${original.plannedOn}`,
              ...(original.incomeSourceId ? { incomeSourceId: original.incomeSourceId } : { commitmentId: original.commitmentId! }),
              plannedOn: original.plannedOn,
              label: t('add.plan.current', { date: formatDayMonth(original.plannedOn) }),
            }
          : null,
      unplannedEssential: original.unplannedEssential,
      rateText: original.fx ? rateInputText(original.fx.rate) : '',
      rateLabel: original.fx?.label ?? '',
      installments: original.installmentCount ?? 1,
      firstDueOn: original.installmentFirstDue,
    };
  }
  if (occurrence) {
    const plan = occurrence.kind === 'income' ? view.plans.incomes.find((p) => p.id === occurrence.planId) : view.plans.commitments.find((p) => p.id === occurrence.planId);
    const planWallet = active.find((w) => w.id === plan?.walletId && w.currency === occurrence.currency);
    const wallet = planWallet ?? active.find((w) => w.currency === occurrence.currency) ?? preferred;
    return {
      ...base,
      type: occurrence.kind === 'income' ? 'income' : 'expense',
      amountText: keypadText(occurrence.amount, occurrence.currency),
      walletId: wallet?.id ?? null,
      categoryId: defaultPlanCategory(occurrence, plan?.categoryId ?? null, view.categories),
      plan: planLinkOf(occurrence),
    };
  }
  return base;
}

interface Props {
  view: CycleView;
  original: LedgerRow | null;
  occurrence: PlanOccurrence | null;
  preset?: { type?: DraftType; walletId?: string };
  onDone: () => void;
  testID?: string;
}

/**
 * Hızlı ekleme ve düzenleme formu. Kimlikler form açıldığında bir kez üretilir:
 * aynı formdan tekrar deneme sunucuda aynı kaydı bulur (çift kayıt yok).
 * Düzenleme, eski kaydı ters kayıtla sıfırlayıp yenisini tek işlemde yazar.
 * Etki önizlemesi `simulatePurchase` iledir; yalnızca bugünkü, raporlama para
 * birimindeki harcanabilir cüzdandan yapılan giderde gösterilir.
 */
export function TransactionForm({ view, original, occurrence, preset = {}, onDone, testID = 'add' }: Props) {
  const { color, space, radius } = useTheme();
  const { client } = useFinance();
  const action = useAction();
  const init = useMemo(() => initialState(view, original, occurrence, preset), []); // eslint-disable-line react-hooks/exhaustive-deps
  const ids = useRef({ tx: newId(), reversal: newId() }).current;
  const editing = original !== null;

  const [type, setType] = useState<DraftType>(init.type);
  const [amountText, setAmountText] = useState(init.amountText);
  const [walletId, setWalletId] = useState<string | null>(init.walletId);
  const [toWalletId, setToWalletId] = useState<string | null>(init.toWalletId);
  const [categoryId, setCategoryId] = useState<string | null>(init.categoryId);
  const [date, setDate] = useState<LocalDate>(init.date);
  const [note, setNote] = useState(init.note);
  const [plan, setPlan] = useState<PlanLink | null>(init.plan);
  const [unplannedEssential, setUnplannedEssential] = useState(init.unplannedEssential);
  const [rateText, setRateText] = useState(init.rateText);
  const [rateLabel, setRateLabel] = useState(init.rateLabel);
  const [installments, setInstallments] = useState(init.installments);
  const [pickedFirstDue, setFirstDue] = useState<LocalDate | null>(init.firstDueOn);
  // Kurun gözlem anı kur girildiğinde sabitlenir; tekrar denemede aynı yük gider.
  const [rateObservedAt, setRateObservedAt] = useState(() => original?.fx?.observedAt ?? new Date().toISOString());
  const [sheet, setSheet] = useState<'category' | 'date' | null>(null);
  const [errors, setErrors] = useState<{ amount?: MessageKey; wallet?: MessageKey; category?: MessageKey; to?: MessageKey; rate?: MessageKey }>({});

  const originalWalletIds = new Set(original?.entries.flatMap((e) => (e.account.type === 'wallet' ? [e.account.id] : [])) ?? []);
  const wallets = view.wallets.filter((w) => w.archivedAt === null || originalWalletIds.has(w.id));
  const wallet = wallets.find((w) => w.id === walletId) ?? null;
  const toWallet = wallets.find((w) => w.id === toWalletId) ?? null;
  const currency: CurrencyCode = wallet?.currency ?? view.currency;
  const categoryKind = type === 'income' ? 'income' : 'expense';
  const parsed = parseAmount(amountText, currency);
  const amount: Minor | null = parsed.ok ? parsed.value : null;
  const crossCurrency = type === 'transfer' && wallet !== null && toWallet !== null && wallet.currency !== toWallet.currency;
  // Taksit yalnızca kartla giderde; ilk vade kartın ekstre günlerinden önerilir.
  const canInstall = type === 'expense' && wallet?.kind === 'credit_card';
  const installmentCount = canInstall ? installments : 1;
  const firstDueOn = pickedFirstDue && compareDates(pickedFirstDue, date) >= 0 ? pickedFirstDue : wallet ? firstInstallmentDue(date, wallet) : date;
  const isCardPayment = type === 'transfer' && toWallet?.kind === 'credit_card';

  const changeType = (next: DraftType) => {
    setType(next);
    setErrors({});
    if ((next === 'income') !== (type === 'income')) setCategoryId(null);
    if (next === 'transfer' || next === 'refund') setPlan(null);
    if (plan && ((next === 'income' && plan.commitmentId) || (next === 'expense' && plan.incomeSourceId))) setPlan(null);
  };

  // Kategoriler: son kullanılanlar önce, sonra sıra; geri kalanı listeden.
  const pool = view.categories.filter((c) => c.kind === categoryKind && (c.archivedAt === null || c.id === init.categoryId));
  const usage = new Map<string, number>();
  for (const r of view.ctx.activeRows) {
    for (const e of r.entries) if (e.account.type === 'category') usage.set(e.account.id, (usage.get(e.account.id) ?? 0) + 1);
  }
  const ranked = [...pool].sort((a, b) => (usage.get(b.id) ?? 0) - (usage.get(a.id) ?? 0) || a.sortOrder - b.sortOrder);
  const quick = ranked.slice(0, QUICK_CATEGORIES);
  const selectedCategory = pool.find((c) => c.id === categoryId);
  if (selectedCategory && !quick.includes(selectedCategory)) quick[quick.length - 1] = selectedCategory;

  // Plan eşleşmesi: bu dönemin karşılanmamış oluşumları (aynı para birimi).
  const candidates = view.ctx.occurrences.filter(
    (o) =>
      (o.settledBy === null || o.settledBy.id === original?.id) &&
      o.currency === currency &&
      ((type === 'income' && o.kind === 'income') || (type === 'expense' && o.kind === 'commitment')),
  );
  const planOptions: PlanLink[] = candidates.map(planLinkOf);
  if (plan && !planOptions.some((p) => p.key === plan.key)) planOptions.unshift(plan);
  const pickPlan = (link: PlanLink | null) => {
    setPlan(link);
    if (!link) return;
    const o = candidates.find((c) => c.key === link.key);
    if (o && !amountText) setAmountText(keypadText(o.amount, o.currency));
    if (o && !categoryId) {
      const p = o.kind === 'income' ? view.plans.incomes.find((x) => x.id === o.planId) : view.plans.commitments.find((x) => x.id === o.planId);
      setCategoryId(defaultPlanCategory(o, p?.categoryId ?? null, view.categories));
    }
  };

  // Kur ve dönüşüm. Kur, raporlama para birimi dışındaki birim üzerinden sorulur ("1 USD kaç TRY?");
  // sunucu ve motor iki yönü de aynı sonuçla dönüştürür.
  // Düzenlemede aynı para birimi çifti korunuyorsa kayıtlı kurun yönü kullanılır (girilen değer onun yönündedir).
  const keepsOriginalPair =
    original?.fx != null &&
    wallet !== null &&
    toWallet !== null &&
    [original.fx.base, original.fx.quote].sort().join() === [wallet.currency, toWallet.currency].sort().join();
  const fxBase: CurrencyCode | null =
    keepsOriginalPair && original?.fx ? original.fx.base : wallet && toWallet ? (wallet.currency === view.currency ? toWallet.currency : wallet.currency) : null;
  const fxQuote: CurrencyCode | null = wallet && toWallet && fxBase ? (fxBase === wallet.currency ? toWallet.currency : wallet.currency) : null;
  const rate = crossCurrency ? parseRate(rateText) : null;
  const booking: FxBooking | null =
    crossCurrency && rate && fxBase && fxQuote
      ? { base: fxBase, quote: fxQuote, rate, observedAt: rateObservedAt, source: 'manual', label: rateLabel.trim() || null }
      : null;
  let toAmount: Minor | null = null;
  if (booking && amount !== null && toWallet && wallet) {
    try {
      toAmount = convertWithSnapshot(amount, wallet.currency, toWallet.currency, { ...booking, sourceLabel: booking.label ?? undefined });
    } catch {
      toAmount = null;
    }
  }

  // Etki önizlemesi.
  const meta = categoryId ? view.ctx.categoryMeta[categoryId] : undefined;
  const impactEligible =
    !editing && type === 'expense' && wallet !== null && wallet.currency === view.currency && walletClass(wallet) !== 'restricted' && view.ctx.input.spendableCash !== undefined;
  let impact: ReturnType<typeof simulatePurchase> | null = null;
  if (impactEligible && date === view.today && amount !== null && amount > 0) {
    try {
      impact = simulatePurchase(view.ctx.input, {
        amount,
        categoryId: categoryId ?? undefined,
        spendingClass: meta?.spendingClass ?? 'variable',
        paceExempt: unplannedEssential || meta?.paceExempt === true || meta?.spendingClass === 'fixed',
        // Kart borcu harcanabilir nakitten düşer; taksitte bu döneme yalnızca ilk taksit yazılır.
        ...(installmentCount > 1 ? { method: 'card' as const, installments: installmentCount, cardPaymentDate: view.today } : {}),
      });
    } catch {
      impact = null;
    }
  }

  const dateOptions = useMemo(() => {
    const list: LocalDate[] = [];
    for (let i = 0; i < DATE_CHOICES; i++) list.push(addDays(view.today, -i));
    if (!list.includes(init.date)) list.push(init.date);
    return list.sort((a, b) => compareDates(b, a)).map((d) => ({ value: d, label: formatWeekdayDate(d) }));
  }, [view.today, init.date]);
  const yesterday = addDays(view.today, -1);

  const save = () => {
    const next: typeof errors = {};
    if (!parsed.ok) next.amount = parsed.key;
    if (!wallet) next.wallet = 'add.pickWallet';
    if (type !== 'transfer' && !categoryId) next.category = 'add.pickCategory';
    if (type === 'transfer') {
      if (!toWallet) next.to = 'add.pickWallet';
      else if (toWallet.id === wallet?.id) next.to = 'add.sameWallet';
    }
    if (crossCurrency && !rate) next.rate = rateText.trim() ? 'add.fx.invalid' : 'add.fx.missing';
    if (crossCurrency && rate && amount !== null && toAmount === null) next.rate = 'add.fx.invalid';
    setErrors(next);
    if (Object.keys(next).length || !wallet || amount === null) return;

    const draft: TransactionDraft = {
      id: ids.tx,
      type,
      amount,
      currency,
      date,
      walletId: wallet.id,
      ...(type !== 'transfer' && categoryId ? { categoryId } : {}),
      ...(type === 'transfer' && toWallet ? { toWalletId: toWallet.id } : {}),
      ...(note.trim() ? { note: note.trim() } : {}),
      ...(crossCurrency && booking && toWallet && toAmount !== null ? { fx: { toCurrency: toWallet.currency, toAmount, booking } } : {}),
      ...(plan && (type === 'income' || type === 'expense')
        ? { plan: { plannedOn: plan.plannedOn, ...(plan.incomeSourceId ? { incomeSourceId: plan.incomeSourceId } : { commitmentId: plan.commitmentId }) } }
        : {}),
      ...(type === 'expense' && unplannedEssential ? { unplannedEssential: true } : {}),
      ...(installmentCount > 1 ? { installments: { count: installmentCount, firstDueOn } } : {}),
    };
    void action
      .run('save', () => (original ? correctTransaction(client, original.id, ids.reversal, draft) : postDraft(client, draft)), [...LEDGER_KEYS, KEYS.plans])
      .then((ok) => ok && onDone());
  };

  const display = amount !== null ? money(amount, currency, { trimZeroFraction: !amountText.includes(',') }) : money(0, currency, { trimZeroFraction: true });
  const metaLine = t('add.summary', {
    date: date === view.today ? t('add.date.today') : date === yesterday ? t('add.date.yesterday') : formatWeekdayDate(date),
    wallet: type === 'transfer' && wallet && toWallet ? `${wallet.name} → ${toWallet.name}` : (wallet?.name ?? '—'),
  });

  if (wallets.length === 0) {
    return <Banner tone="info" message={t('add.noWallet')} testID={`${testID}-no-wallet`} />;
  }

  return (
    <View style={{ gap: space[5] }} testID={testID}>
      <Segmented
        label={t('add.type')}
        segments={TYPES.map((v) => ({ value: v, label: t(`add.type.${v}`), disabled: v === 'transfer' && wallets.length < 2 }))}
        value={type}
        onChange={changeType}
        testID={`${testID}-type`}
      />

      <View style={{ alignItems: 'center', gap: space[1] }}>
        <ThemedText
          variant="display"
          accessibilityLabel={t('add.amountA11y', { amount: display })}
          accessibilityLiveRegion="polite"
          adjustsFontSizeToFit
          numberOfLines={1}
          testID={`${testID}-amount`}
        >
          {display}
        </ThemedText>
        <ThemedText variant="label" tone="secondary" testID={`${testID}-meta`}>
          {metaLine}
        </ThemedText>
        {crossCurrency && toAmount !== null && toWallet ? (
          <ThemedText variant="label" tone="secondary" testID={`${testID}-fx-result`}>
            {t('add.fx.result', { amount: money(toAmount, toWallet.currency) })}
          </ThemedText>
        ) : null}
      </View>
      {errors.amount ? <Banner tone="bad" message={t(errors.amount)} testID={`${testID}-amount-error`} /> : null}

      {type !== 'transfer' ? (
        <View style={{ gap: space[2] }}>
          <ChipGroup label={t('add.category')}>
            {quick.map((c) => (
              <Chip key={c.id} label={categoryLabel(c)} selected={c.id === categoryId} onPress={() => setCategoryId(c.id)} testID={`${testID}-category-${c.systemKey ?? c.id}`} />
            ))}
            {pool.length > quick.length ? <Chip label={t('add.category.more')} selected={false} onPress={() => setSheet('category')} testID={`${testID}-category-more`} /> : null}
          </ChipGroup>
          {errors.category ? <Banner tone="bad" message={t(errors.category)} /> : null}
        </View>
      ) : null}

      <Keypad value={amountText} onChange={setAmountText} currency={currency} testID={`${testID}-keypad`} />

      {/* Etki kartı tuş takımının altında: içeriği tutar girildikçe büyüyüp küçülür; üstte olsaydı
          tuşlar parmağın altından kayardı (iPhone 17 Simulator'da 1000 yerine 1888 girildi). */}
      {impactEligible ? (
        <View style={{ backgroundColor: color.bg.surfaceMuted, borderRadius: radius.card, padding: space[4], gap: space[2] }} testID={`${testID}-impact`}>
          <ThemedText variant="bodyStrong">{t('add.impact.title')}</ThemedText>
          {impact ? (
            <>
              <ImpactRow label={t('add.impact.left')} before={impact.before.allowance.leftToday} after={impact.after.allowance.leftToday} currency={currency} testID={`${testID}-impact-left`} />
              <ImpactRow
                label={t('add.impact.daily')}
                before={impact.before.allowance.dailyFromTomorrow}
                after={impact.after.allowance.dailyFromTomorrow}
                currency={currency}
                testID={`${testID}-impact-daily`}
              />
              {impact.after.allowance.leftToday < 0 ? <Banner tone="bad" message={t('add.impact.over')} testID={`${testID}-impact-over`} /> : null}
              {unplannedEssential || meta?.paceExempt ? <ThemedText variant="caption" tone="secondary">{t('add.impact.exempt')}</ThemedText> : null}
            </>
          ) : (
            <ThemedText variant="caption" tone="secondary">
              {date !== view.today ? t('add.impact.notToday') : t('add.impact.enterAmount')}
            </ThemedText>
          )}
        </View>
      ) : null}

      <Section title={type === 'transfer' ? t('add.fromWallet') : t('add.wallet')}>
        <ChipGroup label={type === 'transfer' ? t('add.fromWallet') : t('add.wallet')}>
          {wallets.map((w) => (
            <Chip
              key={w.id}
              label={w.currency === view.currency ? w.name : `${w.name} · ${w.currency}`}
              selected={w.id === walletId}
              onPress={() => {
                setWalletId(w.id);
                if (w.id === toWalletId) setToWalletId(null);
                if (w.currency !== currency) setPlan(null);
              }}
              testID={`${testID}-wallet-${w.id}`}
            />
          ))}
        </ChipGroup>
        {errors.wallet ? <Banner tone="bad" message={t(errors.wallet)} /> : null}
      </Section>

      {canInstall ? (
        <Section title={t('add.installments')} testID={`${testID}-installments`}>
          <ChipGroup label={t('add.installments')}>
            {[...new Set([...INSTALLMENT_COUNTS, installments])].sort((a, b) => a - b).map((n) => (
              <Chip key={n} label={n === 1 ? t('installments.single') : t('installments.count', { n })} selected={installments === n} onPress={() => setInstallments(n)} testID={`${testID}-installments-${n}`} />
            ))}
          </ChipGroup>
          {installments > 1 ? (
            <>
              <DateField label={t('debt.form.firstDue')} value={firstDueOn} onChange={setFirstDue} today={view.today} min={date} testID={`${testID}-first-due`} />
              {amount !== null && amount >= installments ? (
                <ThemedText variant="caption" tone="secondary" style={styles.pad} testID={`${testID}-installment-plan`}>
                  {t('add.installmentPlan', { n: installments, x: money(allocateEvenly(amount, installments)[0]!, currency) })}
                </ThemedText>
              ) : null}
            </>
          ) : null}
        </Section>
      ) : null}

      {type === 'transfer' ? (
        <Section title={t('add.toWallet')}>
          <ChipGroup label={t('add.toWallet')}>
            {wallets
              .filter((w) => w.id !== walletId)
              .map((w) => (
                <Chip
                  key={w.id}
                  label={w.currency === view.currency ? w.name : `${w.name} · ${w.currency}`}
                  selected={w.id === toWalletId}
                  onPress={() => setToWalletId(w.id)}
                  testID={`${testID}-to-${w.id}`}
                />
              ))}
          </ChipGroup>
          {errors.to ? <Banner tone="bad" message={t(errors.to)} /> : null}
          {isCardPayment ? <Banner tone="info" message={t('add.cardPayment')} testID={`${testID}-card-payment`} /> : null}
        </Section>
      ) : null}

      {crossCurrency && wallet && toWallet ? (
        <Section title={t('add.fx.title')} testID={`${testID}-fx`}>
          <TextField
            label={t('add.fx.rate', { base: fxBase ?? wallet.currency, quote: fxQuote ?? toWallet.currency })}
            hint={t('add.fx.rateHint')}
            value={rateText}
            onChangeText={(v) => {
              setRateText(v);
              setRateObservedAt(new Date().toISOString());
            }}
            keyboardType="decimal-pad"
            inputMode="decimal"
            autoCorrect={false}
            error={errors.rate ? t(errors.rate) : null}
            testID={`${testID}-fx-rate`}
          />
          <TextField
            label={t('add.fx.label', { optional: t('common.optional') })}
            hint={t('add.fx.labelHint')}
            value={rateLabel}
            onChangeText={setRateLabel}
            maxLength={60}
            testID={`${testID}-fx-label`}
          />
        </Section>
      ) : null}

      {type === 'refund' ? <Banner tone="info" message={t('add.refundNote')} /> : null}

      <Section title={t('add.date')}>
        <ChipGroup label={t('add.date')}>
          <Chip label={t('add.date.today')} selected={date === view.today} onPress={() => setDate(view.today)} testID={`${testID}-date-today`} />
          <Chip label={t('add.date.yesterday')} selected={date === yesterday} onPress={() => setDate(yesterday)} testID={`${testID}-date-yesterday`} />
          <Chip
            label={date !== view.today && date !== yesterday ? formatWeekdayDate(date) : t('add.date.other')}
            selected={date !== view.today && date !== yesterday}
            onPress={() => setSheet('date')}
            testID={`${testID}-date-other`}
          />
        </ChipGroup>
      </Section>

      {(type === 'income' || type === 'expense') && planOptions.length > 0 ? (
        <Section title={t('add.plan.title')} testID={`${testID}-plan`}>
          <ChipGroup label={t('add.plan.title')}>
            <Chip label={t('add.plan.none')} selected={plan === null} onPress={() => pickPlan(null)} testID={`${testID}-plan-none`} />
            {planOptions.map((p) => (
              <Chip key={p.key} label={p.label} selected={plan?.key === p.key} onPress={() => pickPlan(p)} testID={`${testID}-plan-${p.key}`} />
            ))}
          </ChipGroup>
          <ThemedText variant="caption" tone="secondary" style={styles.pad}>
            {t('add.plan.detail')}
          </ThemedText>
        </Section>
      ) : null}

      {type === 'expense' ? (
        <RowList>
          <SwitchRow
            label={t('add.unplannedEssential')}
            detail={t('add.unplannedEssentialDetail')}
            value={unplannedEssential}
            onChange={setUnplannedEssential}
            testID={`${testID}-essential`}
          />
        </RowList>
      ) : null}

      <TextField label={`${t('add.note')} (${t('common.optional')})`} value={note} onChangeText={setNote} maxLength={NOTE_MAX} testID={`${testID}-note`} />

      {editing ? <ThemedText variant="caption" tone="secondary" style={styles.pad}>{t('add.editNote')}</ThemedText> : null}
      {action.error ? <Banner tone="bad" message={t(editing && action.error === 'error.invalidData' ? 'tx.linked' : action.error)} testID={`${testID}-error`} /> : null}
      <Button
        label={editing ? t('add.saveEdit') : t('add.save')}
        onPress={save}
        loading={action.busy === 'save'}
        disabled={action.busy !== null}
        testID={`${testID}-save`}
      />

      <PickerSheet
        visible={sheet === 'category'}
        title={t('add.category')}
        options={pool.map((c: Category) => ({ value: c.id, label: categoryLabel(c) }))}
        selected={categoryId ?? ''}
        onSelect={setCategoryId}
        onClose={() => setSheet(null)}
        searchable
        testID={`${testID}-category-sheet`}
      />
      <PickerSheet
        visible={sheet === 'date'}
        title={t('add.date')}
        options={dateOptions}
        selected={date}
        onSelect={setDate}
        onClose={() => setSheet(null)}
        testID={`${testID}-date-sheet`}
      />
    </View>
  );
}

function ImpactRow({ label, before, after, currency, testID }: { label: string; before: Minor; after: Minor; currency: CurrencyCode; testID?: string }) {
  const { space } = useTheme();
  const text = t('add.impact.change', { before: money(before, currency), after: money(after, currency) });
  return (
    <View style={[styles.impactRow, { gap: space[3] }]} accessible accessibilityLabel={`${label}: ${text}`} testID={testID}>
      {/* Etiket doğal genişliğinde kalır: flex: 1 (taban 0) onu büyük tutarda "Bugü/n/kalan" diye
          harf harf bölüyordu. Sığmazsa tutar alt satıra iner ve sağa yaslanır. */}
      <ThemedText style={styles.impactLabel} testID={testID ? `${testID}-label` : undefined}>
        {label}
      </ThemedText>
      <ThemedText variant="amount" style={styles.impactValue} testID={testID ? `${testID}-value` : undefined}>
        {text}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: 8 },
  grow: { flex: 1 },
  impactRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  impactLabel: { flexGrow: 1, flexShrink: 1 },
  impactValue: { flexShrink: 1, marginStart: 'auto', textAlign: 'right' },
});
