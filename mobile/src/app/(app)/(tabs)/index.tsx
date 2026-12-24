import { addDays, compareDates, renderInsightTr } from '@tempo/financial-engine';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useAccount } from '../../../auth/AuthProvider';
import { Loadable } from '../../../components/finance/Loadable';
import { CycleHero } from '../../../components/forms/CycleHero';
import { TideChart } from '../../../components/finance/TideChart';
import { TransactionRow } from '../../../components/finance/TransactionRow';
import { ThemedText } from '../../../components/ThemedText';
import { Badge, type BadgeTone } from '../../../components/ui/Badge';
import { Banner } from '../../../components/ui/Banner';
import { Button } from '../../../components/ui/Button';
import { IconButton, ProgressBar } from '../../../components/ui/Controls';
import { Row, RowList } from '../../../components/ui/RowList';
import { Screen } from '../../../components/ui/Screen';
import { Section } from '../../../components/ui/Section';
import { EmptyState } from '../../../components/ui/States';
import { analyzePeriod, cashBreakdown, shareText } from '../../../data/analysis';
import { categoryLabel, useCycleView, type CycleView } from '../../../data/hooks';
import { t } from '../../../i18n';
import { money } from '../../../lib/amount';
import { formatDayMonth, formatShortDate, formatWeekdayDate, todayIn } from '../../../lib/dates';
import { cycleSummary, type CycleSummary } from '../../../preferences/cycleSummary';
import { useStackedLayout } from '../../../theme/textScale';
import { useTheme } from '../../../theme/ThemeProvider';

const PACE_TONE: Record<string, BadgeTone> = { below: 'ok', on_pace: 'ok', above: 'warn', at_risk: 'bad', exceeded: 'bad' };

function Hero({ view }: { view: CycleView }) {
  const { color, space, radius } = useTheme();
  const { evaluation, series, currency, ctx, today } = view;
  const { allowance, projection } = evaluation;
  const lastDay = addDays(ctx.cycle.end, -1);
  const negPace = projection !== null && projection.atCurrentPace < 0;
  const stacked = useStackedLayout();
  return (
    <View
      accessibilityRole="summary"
      testID="today-hero"
      style={{ backgroundColor: color.bg.hero, borderRadius: radius.card, padding: space[5], gap: space[2] }}
    >
      <ThemedText variant="label" style={{ color: color.text.onHeroMuted }}>
        {t('today.left')}
      </ThemedText>
      <ThemedText variant="display" style={{ color: color.text.onHero }} adjustsFontSizeToFit numberOfLines={1} testID="today-left">
        {money(allowance.leftToday, currency)}
      </ThemedText>
      <ThemedText variant="label" style={{ color: color.text.onHeroMuted }} testID="today-daily">
        {t('today.fromTomorrow', { x: money(allowance.dailyFromTomorrow, currency) })}
      </ThemedText>

      {series ? (
        <View style={{ marginTop: space[3] }}>
          <TideChart series={series} currency={currency} start={ctx.cycle.start} lastDay={lastDay} today={today} />
        </View>
      ) : (
        <ThemedText variant="caption" style={{ color: color.text.onHeroMuted, marginTop: space[2] }} testID="today-no-cash">
          {t('today.noCash')}
        </ThemedText>
      )}

      {projection ? (
        <>
          {/* Büyük yazıda kartlar alt alta; tutar hiçbir boyutta satır ortasından bölünmez. */}
          <View style={[stacked ? styles.endsStacked : styles.ends, { gap: space[3], marginTop: space[3] }]}>
            <View style={[styles.end, !stacked && styles.endRow, { borderColor: color.text.onHeroMuted, borderRadius: radius.control, padding: space[3] }]} testID="today-at-plan">
              <ThemedText variant="caption" style={{ color: color.text.onHeroMuted }}>
                {t('today.planEnd', { date: formatShortDate(lastDay) })}
              </ThemedText>
              <ThemedText variant="amount" style={{ color: color.text.onHero }} adjustsFontSizeToFit numberOfLines={1}>
                {money(projection.atPlan, currency, { signDisplay: 'always' })}
              </ThemedText>
            </View>
            <View style={[styles.end, !stacked && styles.endRow, { borderColor: color.chart.pace, borderRadius: radius.control, padding: space[3] }]} testID="today-at-pace">
              <ThemedText variant="caption" style={{ color: negPace ? color.chart.negative : color.chart.pace }}>
                {negPace ? t('today.paceEndNeg') : t('today.paceEnd')}
              </ThemedText>
              <ThemedText variant="amount" style={{ color: negPace ? color.chart.negative : color.chart.pace }} adjustsFontSizeToFit numberOfLines={1}>
                {money(projection.atCurrentPace, currency, { signDisplay: 'always' })}
              </ThemedText>
            </View>
          </View>
          <ThemedText variant="caption" style={{ color: color.text.onHeroMuted }}>
            {t('today.projectionNote')}
          </ThemedText>
        </>
      ) : null}
    </View>
  );
}

/** Kurulum yapılmamış: ne cüzdan ne plan var. Tutar gösterilmez, yalnızca dönem ve kurulum çağrısı. */
function needsSetup(view: CycleView): boolean {
  return !view.wallets.some((w) => w.archivedAt === null) && view.plans.incomes.length + view.plans.commitments.length === 0;
}

function TodayBody({ view, summary }: { view: CycleView; summary: CycleSummary }) {
  const { color, space, radius, borderWidth } = useTheme();
  const router = useRouter();
  const stacked = useStackedLayout();
  const { evaluation, ctx, currency, today, wallets, categories } = view;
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
      <Hero view={view} />

      {/* Büyük yazıda iki düğme alt alta: yan yana kalınca "Cüzdan/lar" diye bölünüyordu (SE, %200). */}
      <View style={[stacked ? styles.endsStacked : styles.actions, { gap: space[3] }]} testID="today-actions">
        <View style={!stacked && styles.flex}>
          <Button variant="secondary" label={t('today.wallets')} onPress={() => router.push('/wallets')} testID="today-open-wallets" />
        </View>
        <View style={!stacked && styles.flex}>
          <Button variant="secondary" label={t('today.history')} onPress={() => router.push('/history')} testID="today-open-history" />
        </View>
      </View>

      {!hasIncomePlan ? <Banner tone="info" message={t('today.noIncomePlan')} testID="today-no-income" /> : null}
      {plan.isDeficit ? <Banner tone="warn" message={t('today.deficit')} testID="today-deficit" /> : null}
      {allowance.limitedBy === 'cash' ? <Banner tone="info" message={t('today.limitedByCash')} testID="today-cash-limited" /> : null}
      {ctx.foreignWallets.length > 0 ? (
        <Banner tone="info" message={t('today.foreign', { n: ctx.foreignWallets.length })} testID="today-foreign" />
      ) : null}

      <View
        testID="today-pace"
        style={{ backgroundColor: color.bg.surface, borderRadius: radius.card, borderWidth: borderWidth.hairline, borderColor: color.border.divider, padding: space[5], gap: space[2] }}
      >
        <Badge label={t(`pace.${pace.state}`)} tone={PACE_TONE[pace.state] ?? 'neutral'} />
        <ThemedText>{t('today.paceText', { expected: money(pace.expectedByNow, currency), actual: money(pace.actual, currency) })}</ThemedText>
        {insight ? (
          <ThemedText variant="caption" tone="secondary" testID="today-insight">
            {insight}
          </ThemedText>
        ) : null}
      </View>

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
          <ThemedText variant="caption" tone="secondary" style={{ paddingHorizontal: space[2] }}>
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
        <ThemedText variant="caption" tone="secondary" style={{ paddingHorizontal: space[2] }}>
          {t('today.period.note')}
        </ThemedText>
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
                <View
                  key={c.categoryId}
                  accessible
                  accessibilityLabel={t('analysis.categoryA11y', { name: label, amount: money(c.amount, currency), x: shareText(c.shareBp) })}
                  style={[
                    { paddingVertical: space[3], paddingHorizontal: space[5], gap: space[2] },
                    i > 0 && { borderTopWidth: borderWidth.hairline, borderTopColor: color.border.divider },
                  ]}
                >
                  <View style={[styles.ends, { gap: space[3], alignItems: 'center' }]}>
                    <ThemedText variant="body" style={styles.flex} numberOfLines={1}>
                      {label}
                    </ThemedText>
                    <ThemedText variant="label" tone="secondary">
                      {`${money(c.amount, currency)} · %${shareText(c.shareBp)}`}
                    </ThemedText>
                  </View>
                  <ProgressBar value={c.shareBp} max={10_000} label={label} tone="spend" />
                </View>
              );
            })}
          </RowList>
        </Section>
      ) : null}

      {upcoming.length > 0 ? (
        <Section title={t('today.upcoming')} testID="today-upcoming">
          <RowList>
            {upcoming.map((o, i) => {
              const overdue = o.settledBy === null && compareDates(o.dueOn, today) < 0;
              const detail = o.settledBy
                ? t('today.settledOn', { date: formatDayMonth(o.dueOn) })
                : overdue
                  ? `${formatDayMonth(o.dueOn)} · ${t('today.overdue')}`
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
 * Bugün (önizleme Bugün). Rakamların tamamı `evaluateCycle` ve `cycleSeries`
 * çıktısıdır; girdi defter, cüzdanlar ve planlardan kurulur (cycleInput.ts).
 * Tahminler, beklenen gelir, kart limiti, transfer ve alacak nakit diye gösterilmez.
 */
export default function Today() {
  const { space } = useTheme();
  const router = useRouter();
  const { profile, cycle } = useAccount();
  const data = useCycleView();
  const today = todayIn(profile.timezone);
  const summary = cycle ? cycleSummary(cycle, today) : null;
  // Önizlemedeki gibi başlık maaşa kalan gündür; kurulum yapılmamışken selamlama ve dönem kartı kalır.
  const setupDone = data.view !== null && !needsSetup(data.view);
  const greeting = profile.displayName ? t('today.greeting', { name: profile.displayName }) : t('today.greetingAnon');
  const heading =
    setupDone && summary ? (summary.daysToPayday === 1 ? t('today.paydayTomorrow') : t('today.payday', { n: summary.daysToPayday })) : greeting;

  return (
    <Screen aboveTabBar testID="today-screen">
      <View style={[styles.header, { gap: space[3] }]}>
        <View style={styles.flex}>
          <ThemedText variant="label" tone="secondary" testID="today-date">
            {formatWeekdayDate(today)}
          </ThemedText>
          <ThemedText variant="heading" accessibilityRole="header" numberOfLines={1} testID="today-heading">
            {heading}
          </ThemedText>
        </View>
        <IconButton icon="gear" label={t('today.settings')} onPress={() => router.push('/settings')} testID="open-settings" />
      </View>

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
  ends: { flexDirection: 'row' },
  endsStacked: { flexDirection: 'column' },
  end: { borderWidth: 1, gap: 2 },
  endRow: { flex: 1 },
});
