import { addDays, compareDates, renderInsightTr } from '@tempo/financial-engine';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useAccount } from '../../../auth/AuthProvider';
import { BalanceChart } from '../../../components/charts/BalanceChart';
import { BeatStrip } from '../../../components/charts/BeatStrip';
import { categoryIcon } from '../../../components/finance/categoryIcon';
import { CategoryRow } from '../../../components/finance/CategoryRow';
import { Loadable } from '../../../components/finance/Loadable';
import { CycleHero } from '../../../components/forms/CycleHero';
import { TransactionRow } from '../../../components/finance/TransactionRow';
import { ThemedText } from '../../../components/ThemedText';
import { Banner } from '../../../components/ui/Banner';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { IconButton } from '../../../components/ui/Controls';
import { Row, RowList } from '../../../components/ui/RowList';
import { Screen } from '../../../components/ui/Screen';
import { Section } from '../../../components/ui/Section';
import { EmptyState } from '../../../components/ui/States';
import { analyzePeriod, cashBreakdown, shareText } from '../../../data/analysis';
import { categoryLabel, useCycleView, type CycleView } from '../../../data/hooks';
import { t } from '../../../i18n';
import { money } from '../../../lib/amount';
import { formatDayMonth, formatWeekdayDate, todayIn } from '../../../lib/dates';
import { cycleSummary, type CycleSummary } from '../../../preferences/cycleSummary';
import { useFieldStatusBar } from '../../../theme/statusBar';
import { useStackedLayout } from '../../../theme/textScale';
import { useTheme } from '../../../theme/ThemeProvider';

/** Tempo alanının rengi: sakin (planda ya da altında), hızlı, aşım. Durum cümlesi her zaman yazıyla da verilir. */
const FIELD = { below: 'calm', on_pace: 'calm', above: 'fast', at_risk: 'over', exceeded: 'over' } as const;

/**
 * Tempo alanı: bugün harcanabilecek tutar, temponun cümlesi ve dönemin günlük
 * vuruşları. Alanın mürekkebi ve dolgusu iki temada da aynıdır.
 */
function TodayField({ view, heading, date }: { view: CycleView; heading: string; date: string }) {
  const { color, space } = useTheme();
  const router = useRouter();
  const { evaluation, currency, rhythm } = view;
  const { allowance, pace } = evaluation;
  const ink = { color: color.pace.ink };
  const muted = { color: color.pace.inkMuted };
  return (
    <View style={{ gap: space[6] }}>
      <View style={[styles.header, { gap: space[3] }]}>
        <View style={styles.flex}>
          <ThemedText variant="bodyStrong" accessibilityRole="header" style={ink} testID="today-heading">
            {heading}
          </ThemedText>
          <ThemedText variant="label" style={muted} testID="today-date">
            {date}
          </ThemedText>
        </View>
        <IconButton icon="gear" label={t('today.settings')} onField onPress={() => router.push('/settings')} testID="open-settings" />
      </View>

      <View accessibilityRole="summary" testID="today-hero">
        <ThemedText variant="body" style={ink}>
          {t('today.left')}
        </ThemedText>
        <ThemedText variant="hero" style={ink} adjustsFontSizeToFit numberOfLines={1} testID="today-left">
          {money(allowance.leftToday, currency)}
        </ThemedText>
        <ThemedText variant="state" style={ink} testID="today-state">
          {t(`pace.${pace.state}`)}
        </ThemedText>
        <ThemedText variant="label" style={[muted, { marginTop: space[1] }]} testID="today-daily">
          {t('today.fromTomorrow', { x: money(allowance.dailyFromTomorrow, currency) })}
        </ThemedText>
      </View>

      <BeatStrip rhythm={rhythm} currency={currency} surface="field" background={color.pace[FIELD[pace.state]]} animate testID="today-beats" />
    </View>
  );
}

/** Kurulum yapılmamış: ne cüzdan ne plan var. Tutar gösterilmez, yalnızca dönem ve kurulum çağrısı. */
function needsSetup(view: CycleView): boolean {
  return !view.wallets.some((w) => w.archivedAt === null) && view.plans.incomes.length + view.plans.commitments.length === 0;
}

function TodayBody({ view, summary }: { view: CycleView; summary: CycleSummary }) {
  const { space } = useTheme();
  const router = useRouter();
  const stacked = useStackedLayout();
  const { evaluation, series, ctx, currency, today, wallets, categories } = view;
  const { plan, pace, allowance, insights } = evaluation;

  if (needsSetup(view)) {
    return (
      <>
        <CycleHero summary={summary} testID="today-cycle" />
        <EmptyState icon="wallet" title={t('setup.cta.title')} body={t('setup.cta.body')} testID="today-setup">
          <Button label={t('setup.cta.start')} onPress={() => router.push('/setup')} testID="today-setup-start" />
          <Button variant="text" label={t('add.addWallet')} onPress={() => router.push('/wallets/new')} testID="today-add-wallet" />
        </EmptyState>
      </>
    );
  }

  const names = Object.fromEntries(categories.map((c) => [c.id, categoryLabel(c)]));
  const insight = insights[0] ? renderInsightTr(insights[0], currency, names) : null;
  const hasIncomePlan = ctx.occurrences.some((o) => o.kind === 'income');
  const upcoming = ctx.occurrences.filter((o) => o.settledBy === null || compareDates(o.dueOn, today) >= 0);
  const recent = ctx.activeRows.slice(0, 5);
  const period = analyzePeriod(view);
  const breakdown = cashBreakdown(view);

  return (
    <>
      {/* Alandaki cümlenin gerekçesi: beklenen ve gerçekleşen harcama, en önemli tek öneri. */}
      <View testID="today-pace" style={{ gap: space[2] }}>
        <ThemedText>{t('today.paceText', { expected: money(pace.expectedByNow, currency), actual: money(pace.actual, currency) })}</ThemedText>
        {insight ? (
          <ThemedText tone="secondary" testID="today-insight">
            {insight}
          </ThemedText>
        ) : null}
      </View>

      {!hasIncomePlan ? <Banner tone="info" message={t('today.noIncomePlan')} testID="today-no-income" /> : null}
      {plan.isDeficit ? <Banner tone="warn" message={t('today.deficit')} testID="today-deficit" /> : null}
      {allowance.limitedBy === 'cash' ? <Banner tone="info" message={t('today.limitedByCash')} testID="today-cash-limited" /> : null}
      {ctx.foreignWallets.length > 0 ? (
        <Banner tone="info" message={t('today.foreign', { n: ctx.foreignWallets.length })} testID="today-foreign" />
      ) : null}

      {series ? (
        <Card>
          <BalanceChart title={t('today.periodEnd')} series={series} currency={currency} start={ctx.cycle.start} lastDay={addDays(ctx.cycle.end, -1)} today={today} />
          <ThemedText variant="caption" tone="secondary">
            {t('today.projectionNote')}
          </ThemedText>
        </Card>
      ) : (
        <Banner tone="info" message={t('today.noCash')} testID="today-no-cash" />
      )}

      {/* Büyük yazıda iki düğme alt alta: yan yana kalınca "Cüzdan/lar" diye bölünüyordu (SE, %200). */}
      <View style={[stacked ? styles.stack : styles.actions, { gap: space[3] }]} testID="today-actions">
        <View style={!stacked && styles.flex}>
          <Button variant="secondary" label={t('today.wallets')} onPress={() => router.push('/wallets')} testID="today-open-wallets" />
        </View>
        <View style={!stacked && styles.flex}>
          <Button variant="secondary" label={t('today.history')} onPress={() => router.push('/history')} testID="today-open-history" />
        </View>
      </View>

      {upcoming.length > 0 ? (
        <Section title={t('today.upcoming')} testID="today-upcoming">
          <RowList>
            {upcoming.map((o, i) => {
              const overdue = o.settledBy === null && compareDates(o.dueOn, today) < 0;
              const detail = o.settledBy
                ? t('today.settledOn', { date: formatDayMonth(o.dueOn) })
                : overdue
                  ? t('today.overdueOn', { date: formatDayMonth(o.dueOn) })
                  : t('today.expectedOn', { date: formatDayMonth(o.dueOn) });
              return (
                <Row
                  key={o.key}
                  label={o.name}
                  detail={detail}
                  value={`${o.kind === 'income' ? '+' : '−'}${money(o.amount, o.currency)}`}
                  divider={i > 0}
                  onPress={o.settledBy ? () => router.push(`/transaction/${o.settledBy!.id}`) : () => router.push({ pathname: '/add', params: { plan: o.key } })}
                  accessibilityHint={o.settledBy ? undefined : t('today.recordA11y', { name: o.name })}
                  testID={`today-plan-${o.key}`}
                />
              );
            })}
          </RowList>
        </Section>
      ) : null}

      <Section
        title={t('today.recent')}
        action={recent.length > 0 ? <Button variant="text" label={t('today.seeAll')} onPress={() => router.push('/history')} testID="today-see-all" /> : undefined}
        testID="today-recent"
      >
        <RowList>
          {recent.length === 0 ? <Row label={t('today.noRecent')} /> : null}
          {recent.map((r, i) => (
            <TransactionRow key={r.id} row={r} wallets={wallets} categories={categories} divider={i > 0} onPress={() => router.push(`/transaction/${r.id}`)} />
          ))}
        </RowList>
      </Section>

      {period.categories.length >= 2 ? (
        <Section
          title={t('today.topCategories')}
          action={<Button variant="text" label={t('today.openAnalysis')} onPress={() => router.push('/analysis')} testID="today-open-analysis" />}
          testID="today-top-categories"
        >
          <RowList>
            {period.categories.slice(0, 3).map((c, i) => {
              const label = names[c.categoryId] ?? categoryLabel(undefined);
              return (
                <CategoryRow
                  key={c.categoryId}
                  icon={categoryIcon(categories.find((k) => k.id === c.categoryId))}
                  name={label}
                  amount={money(c.amount, currency)}
                  share={t('analysis.share', { x: shareText(c.shareBp) })}
                  value={c.amount}
                  max={period.categories[0]!.amount}
                  divider={i > 0}
                  onPress={() => router.push({ pathname: '/history', params: { categoryId: c.categoryId, from: period.start, to: period.lastDay } })}
                  accessibilityLabel={t('analysis.categoryA11y', { name: label, amount: money(c.amount, currency), x: shareText(c.shareBp) })}
                  testID={`today-category-${c.categoryId}`}
                />
              );
            })}
          </RowList>
        </Section>
      ) : null}

      {breakdown ? (
        <Section title={t('today.breakdown')} testID="today-breakdown">
          <RowList>
            <Row label={t('today.breakdown.cash')} value={money(breakdown.cash, currency)} testID="today-breakdown-cash" />
            {breakdown.expected > 0 ? (
              <Row label={t('today.breakdown.expected')} value={money(breakdown.expected, currency)} divider testID="today-breakdown-expected" />
            ) : null}
            <Row label={t('today.breakdown.bills')} value={money(breakdown.bills, currency)} divider testID="today-breakdown-bills" />
            {breakdown.reserved !== 0 ? (
              <Row label={t('today.breakdown.reserved')} value={money(breakdown.reserved, currency)} divider testID="today-breakdown-reserved" />
            ) : null}
            {breakdown.spentToday !== 0 ? (
              <Row label={t('today.breakdown.spentToday')} value={money(breakdown.spentToday, currency)} divider testID="today-breakdown-spent-today" />
            ) : null}
            <Row label={t('today.breakdown.free')} value={money(breakdown.free, currency)} divider testID="today-breakdown-free" />
          </RowList>
          <ThemedText variant="caption" tone="secondary">
            {t('today.breakdown.note')}
          </ThemedText>
        </Section>
      ) : null}

      <Section title={t('today.period')} testID="today-period">
        <RowList>
          <Row label={t('today.period.income')} value={money(period.receivedIncome, currency)} testID="today-period-income" />
          <Row label={t('today.period.bills')} value={money(period.commitmentsPaid, currency)} divider testID="today-period-bills" />
          <Row label={t('today.period.spent')} value={money(period.spent, currency)} divider testID="today-period-spent" />
        </RowList>
        <ThemedText variant="caption" tone="secondary">
          {t('today.period.note')}
        </ThemedText>
      </Section>

      <Section title={t('today.manage')}>
        <RowList>
          <Row label={t('today.calendar')} icon="calendar" onPress={() => router.push('/calendar')} testID="today-open-calendar" />
          <Row label={t('today.budgets')} icon="chart" onPress={() => router.push('/budgets')} divider testID="today-open-budgets" />
          <Row label={t('today.debts')} icon="transfer" onPress={() => router.push('/debts')} divider testID="today-open-debts" />
          <Row label={t('today.plans')} icon="list" onPress={() => router.push('/plans')} divider testID="today-open-plans" />
          <Row label={t('today.categories')} icon="tag" onPress={() => router.push('/categories')} divider testID="today-open-categories" />
        </RowList>
      </Section>
    </>
  );
}

/**
 * Bugün. Rakamların tamamı `evaluateCycle`, `dailyRhythm` ve `cycleSeries`
 * çıktısıdır; girdi defter, cüzdanlar ve planlardan kurulur (cycleInput.ts).
 * Tahminler, beklenen gelir, kart limiti, transfer ve alacak nakit diye gösterilmez.
 */
export default function Today() {
  const { color, space } = useTheme();
  const router = useRouter();
  const { profile, cycle } = useAccount();
  const data = useCycleView();
  const today = todayIn(profile.timezone);
  const summary = cycle ? cycleSummary(cycle, today) : null;
  // Kurulum yapılmamışken selamlama ve dönem kartı; sonrasında tempo alanı ve maaşa kalan gün.
  const ready = summary !== null && data.view !== null && !needsSetup(data.view) ? { view: data.view, summary } : null;
  useFieldStatusBar(ready !== null);
  const date = formatWeekdayDate(today);

  return (
    <Screen
      aboveTabBar
      testID="today-screen"
      field={
        ready
          ? {
              background: color.pace[FIELD[ready.view.evaluation.pace.state]],
              content: (
                <TodayField
                  view={ready.view}
                  date={date}
                  heading={ready.summary.daysToPayday === 1 ? t('today.paydayTomorrow') : t('today.payday', { n: ready.summary.daysToPayday })}
                />
              ),
            }
          : undefined
      }
    >
      {ready ? null : (
        <View style={[styles.header, { gap: space[3] }]}>
          <View style={styles.flex}>
            <ThemedText variant="label" tone="secondary" testID="today-date">
              {date}
            </ThemedText>
            <ThemedText variant="title" accessibilityRole="header" numberOfLines={2} testID="today-heading">
              {profile.displayName ? t('today.greeting', { name: profile.displayName }) : t('today.greetingAnon')}
            </ThemedText>
          </View>
          <IconButton icon="gear" label={t('today.settings')} onPress={() => router.push('/settings')} testID="open-settings" />
        </View>
      )}

      {!summary ? (
        <Banner tone="info" message={t('today.noCycle')} />
      ) : (
        <Loadable state={data} testID="today">
          {() => (data.view ? <TodayBody view={data.view} summary={summary} /> : null)}
        </Loadable>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  actions: { flexDirection: 'row' },
  stack: { flexDirection: 'column' },
});
