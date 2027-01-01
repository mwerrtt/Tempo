import { sumMinor, weekdayAverages } from '@tempo/financial-engine';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useAccount } from '../../../auth/AuthProvider';
import { BeatStrip } from '../../../components/charts/BeatStrip';
import { SplitBar } from '../../../components/charts/SplitBar';
import { WeekdayBars } from '../../../components/charts/WeekdayBars';
import { categoryIcon } from '../../../components/finance/categoryIcon';
import { CategoryRow } from '../../../components/finance/CategoryRow';
import { Loadable } from '../../../components/finance/Loadable';
import { Icon } from '../../../components/Icon';
import { ThemedText } from '../../../components/ThemedText';
import { Banner } from '../../../components/ui/Banner';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { IconButton, ProgressBar } from '../../../components/ui/Controls';
import { Row, RowList, useRowStyle } from '../../../components/ui/RowList';
import { Screen } from '../../../components/ui/Screen';
import { Section } from '../../../components/ui/Section';
import { Segmented } from '../../../components/ui/Segmented';
import { EmptyState } from '../../../components/ui/States';
import { analyzePeriod, csvFileName, ledgerCsv, MAX_PAST_PERIODS, percentOf, periodAnchor, shareText, type PeriodAnalysis } from '../../../data/analysis';
import { correctionStatus, fetchAllInRange } from '../../../data/finance';
import { categoryLabel, useCycleView, type CycleView } from '../../../data/hooks';
import { useFinance } from '../../../data/store';
import { t, type MessageKey } from '../../../i18n';
import { money } from '../../../lib/amount';
import { formatShortDate, todayIn } from '../../../lib/dates';
import { useStackedLayout } from '../../../theme/textScale';
import { shareTextFile, SharingUnavailableError } from '../../../lib/shareFile';
import { useTheme } from '../../../theme/ThemeProvider';

type View_ = 'month' | 'categories';

/** Plan karşısında gerçekleşen: etiket, "yapılan / plan · %" ve çubuk; `expected` bugüne kadar planlanan noktadır. */
function PlanRow({ label, done, planned, expected, currency, divider, testID }: { label: string; done: number; planned: number; expected?: number; currency: string; divider?: boolean; testID: string }) {
  const { space } = useTheme();
  const rowStyle = useRowStyle();
  const stacked = useStackedLayout();
  const p = percentOf(done, planned);
  const text = planned > 0 ? t('analysis.ofPlan', { done: money(done, currency), planned: money(planned, currency), p }) : t('analysis.noPlan', { done: money(done, currency) });
  const max = Math.max(planned, done, 1);
  return (
    <View testID={testID} accessible accessibilityLabel={`${label}, ${text}`} style={[rowStyle(false, divider), { gap: space[2] }]}>
      {/* Etiket doğal genişliğinde: flex: 1 (taban 0) iken uzun tutar etiketi sıfır genişliğe itiyor,
          %200 yazıda "Sabit ödemeler" hiç görünmüyordu. Büyük yazıda alt alta, aksi hâlde sığmazsa tutar alta iner. */}
      <View style={[stacked ? styles.stack : styles.wrapLine, { columnGap: space[3], rowGap: 2 }]} testID={`${testID}-line`}>
        <ThemedText variant="body" style={!stacked && styles.wrapLabel} testID={`${testID}-label`}>
          {label}
        </ThemedText>
        <ThemedText variant="label" tone="secondary" style={!stacked && styles.wrapValue} testID={`${testID}-value`}>
          {text}
        </ThemedText>
      </View>
      <ProgressBar value={Math.max(0, done)} max={max} label={text} tone="spend" marker={expected !== undefined && planned > 0 ? expected / max : undefined} />
    </View>
  );
}

/** Haftanın günü ortalaması için en az iki haftalık kayıt gerekir; daha azı rastlantıdır. */
const WEEKDAY_MIN_DAYS = 14;

function MonthView({ a, view }: { a: PeriodAnalysis; view: CycleView }) {
  const { color, space } = useTheme();
  const router = useRouter();
  const { currency, rhythm } = view;
  const hasIncome = a.receivedIncome > 0;
  const essential = sumMinor([a.split.variable, a.split.exempt]);
  const outflow = sumMinor([a.commitmentsPaid, a.spent]);
  const weekdays = weekdayAverages(rhythm);
  const recordedDays = weekdays.reduce((n, w) => n + w.days, 0);
  return (
    <>
      <View accessible accessibilityLabel={`${t('analysis.kept')}, ${money(a.kept, currency)}. ${t('analysis.keptNote')}`} testID="analysis-kept">
        <ThemedText>{t('analysis.kept')}</ThemedText>
        <ThemedText variant="display" adjustsFontSizeToFit numberOfLines={1} testID="analysis-kept-amount">
          {money(a.kept, currency)}
        </ThemedText>
        <ThemedText variant="caption" tone="secondary" style={{ marginTop: space[2] }}>
          {t('analysis.keptNote')}
        </ThemedText>
      </View>

      <Card>
        <ThemedText variant="heading" accessibilityRole="header">
          {hasIncome ? t('analysis.where') : t('analysis.whereSpent')}
        </ThemedText>
        <Pressable
          onPress={() => router.push({ pathname: '/history', params: { kind: 'income', from: a.start, to: a.lastDay } })}
          accessibilityRole="button"
          accessibilityLabel={`${t('analysis.income')}, ${money(a.receivedIncome, currency)}`}
          accessibilityHint={t('analysis.openIncome')}
          testID="analysis-income"
          style={({ pressed }) => [styles.line, { minHeight: 44, gap: space[3], opacity: pressed ? 0.6 : 1 }]}
        >
          <View style={styles.grow}>
            <ThemedText variant="caption" tone="secondary">
              {t('analysis.income')}
            </ThemedText>
            <ThemedText variant="title" adjustsFontSizeToFit numberOfLines={1} testID="analysis-income-amount">
              {money(a.receivedIncome, currency)}
            </ThemedText>
            {a.isCurrent && a.expectedIncomeRemaining > 0 ? (
              <ThemedText variant="caption" tone="secondary">
                {t('analysis.expectedIncome', { amount: money(a.expectedIncomeRemaining, currency) })}
              </ThemedText>
            ) : null}
            {a.receivedIncome === 0 ? (
              <ThemedText variant="caption" tone="secondary">
                {t('analysis.noIncome')}
              </ThemedText>
            ) : null}
          </View>
          <Icon name="forward" color={color.text.secondary} size={18} />
        </Pressable>
        {hasIncome || outflow > 0 ? (
          <SplitBar
            label={hasIncome ? t('analysis.where') : t('analysis.whereSpent')}
            parts={[
              { key: 'fixed', label: t('analysis.row.fixed'), amount: a.commitmentsPaid, value: money(a.commitmentsPaid, currency), tone: 'fixed' },
              { key: 'essential', label: t('analysis.part.essential'), amount: essential, value: money(essential, currency), tone: 'variable' },
              { key: 'free', label: t('analysis.part.free'), amount: a.split.discretionary, value: money(a.split.discretionary, currency), tone: 'discretionary' },
              ...(hasIncome ? [{ key: 'rest', label: t('analysis.part.rest'), amount: a.kept, value: money(a.kept, currency), tone: 'rest' as const }] : []),
            ]}
            testID="analysis-split"
          />
        ) : null}
        {a.split.exempt !== 0 ? (
          <ThemedText variant="caption" tone="secondary" testID="analysis-exempt">
            {t('analysis.exemptNote', { x: money(a.split.exempt, currency) })}
          </ThemedText>
        ) : null}
      </Card>

      <Section title={t('analysis.vsPlan')}>
        <RowList>
          <PlanRow label={t('analysis.row.fixed')} done={a.commitmentsPaid} planned={a.commitmentsTotal} currency={currency} testID="analysis-fixed" />
          <PlanRow
            label={t('analysis.row.free')}
            done={a.spent}
            planned={Math.max(0, a.pool)}
            expected={a.isCurrent ? view.evaluation.pace.expectedByNow : undefined}
            currency={currency}
            divider
            testID="analysis-free"
          />
        </RowList>
        {a.isCurrent && a.pool > 0 ? (
          <ThemedText variant="caption" tone="secondary">
            {t('analysis.markerNote', { x: money(view.evaluation.pace.expectedByNow, currency) })}
          </ThemedText>
        ) : null}
      </Section>

      <Card testID="analysis-days">
        <ThemedText variant="heading" accessibilityRole="header">
          {t('analysis.days')}
        </ThemedText>
        <BeatStrip rhythm={rhythm} currency={currency} surface="card" background={color.bg.surface} isCurrent={a.isCurrent} testID="analysis-beats" />
        <ThemedText variant="caption" tone="secondary">
          {t(a.split.exempt !== 0 ? 'analysis.daysNoteExempt' : 'analysis.daysNote')}
        </ThemedText>
      </Card>

      {recordedDays >= WEEKDAY_MIN_DAYS && weekdays.some((w) => (w.average ?? 0) > 0) ? (
        <Card>
          <ThemedText variant="heading" accessibilityRole="header">
            {t('analysis.weekday')}
          </ThemedText>
          <WeekdayBars averages={weekdays} currency={currency} testID="analysis-weekdays" />
        </Card>
      ) : null}

      {a.freeRemaining !== null ? (
        <Section title={t('analysis.remaining')} testID="analysis-remaining">
          <RowList>
            <Row label={t('analysis.rem.bills')} value={money(a.commitmentsRemainingCash, currency)} />
            <Row label={t('analysis.rem.free')} value={money(a.freeRemaining, currency)} divider testID="analysis-rem-free" />
          </RowList>
        </Section>
      ) : null}
    </>
  );
}

function CategoriesView({ a, view }: { a: PeriodAnalysis; view: CycleView }) {
  const router = useRouter();
  const { currency, categories } = view;
  const find = (id: string) => categories.find((c) => c.id === id);
  const name = (id: string) => categoryLabel(find(id));
  const open = (categoryId: string) => router.push({ pathname: '/history', params: { categoryId, from: a.start, to: a.lastDay } });

  if (a.categories.length === 0 && a.fixed.length === 0) {
    return <EmptyState icon="chart" title={t('analysis.empty')} body={t('analysis.emptyBody')} testID="analysis-categories-empty" />;
  }
  return (
    <>
      <View accessible accessibilityLabel={`${t('analysis.judgedTotal')}, ${money(a.categoriesTotal, currency)}`} testID="analysis-judged">
        <ThemedText>{t('analysis.judgedTotal')}</ThemedText>
        <ThemedText variant="display" adjustsFontSizeToFit numberOfLines={1} testID="analysis-judged-amount">
          {money(a.categoriesTotal, currency)}
        </ThemedText>
      </View>

      {a.categories.length > 0 ? (
        <RowList testID="analysis-category-list">
          {a.categories.map((c, i) => {
            const label = name(c.categoryId);
            const share = shareText(c.shareBp);
            return (
              <CategoryRow
                key={c.categoryId}
                icon={categoryIcon(find(c.categoryId))}
                name={label}
                amount={money(c.amount, currency)}
                share={t('analysis.share', { x: share })}
                value={c.amount}
                max={a.categories[0]!.amount}
                divider={i > 0}
                onPress={() => open(c.categoryId)}
                accessibilityLabel={t('analysis.categoryA11y', { name: label, amount: money(c.amount, currency), x: share })}
                testID={`analysis-category-${c.categoryId}`}
              />
            );
          })}
        </RowList>
      ) : null}

      {a.netRefunds.length > 0 ? (
        <ThemedText variant="caption" tone="secondary" testID="analysis-net-refunds">
          {t('analysis.netRefunds', { list: a.netRefunds.map((r) => `${name(r.categoryId)} ${money(r.amount, currency)}`).join(', ') })}
        </ThemedText>
      ) : null}

      {a.fixed.length > 0 ? (
        <Section title={t('analysis.fixedList')} testID="analysis-fixed-list">
          <RowList>
            {a.fixed.map((f, i) => (
              <Row key={f.categoryId} label={name(f.categoryId)} value={money(f.amount, currency)} divider={i > 0} onPress={() => open(f.categoryId)} testID={`analysis-fixed-${f.categoryId}`} />
            ))}
          </RowList>
          <ThemedText variant="caption" tone="secondary">
            {t('analysis.fixedNote')}
          </ThemedText>
        </Section>
      ) : null}
    </>
  );
}

function ExportSection({ a, view }: { a: PeriodAnalysis; view: CycleView }) {
  const { space } = useTheme();
  const { client } = useFinance();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ key: MessageKey; tone: 'bad' | 'info' } | null>(null);
  const run = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const rows = await fetchAllInRange(client, a.start, a.lastDay);
      if (!rows.some((r) => ['active', 'replacement'].includes(correctionStatus(r)))) {
        setMessage({ key: 'analysis.exportEmpty', tone: 'info' });
        return;
      }
      const csv = ledgerCsv(rows, view.wallets, view.categories);
      await shareTextFile(csvFileName(a.start, a.lastDay), csv, { mimeType: 'text/csv', uti: 'public.comma-separated-values-text', title: t('analysis.exportTitle') });
    } catch (e) {
      setMessage({ key: e instanceof SharingUnavailableError ? 'analysis.exportUnavailable' : 'analysis.exportFailed', tone: 'bad' });
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ gap: space[2] }}>
      {message ? <Banner tone={message.tone} message={t(message.key)} testID="analysis-export-message" /> : null}
      <Button variant="secondary" label={t('analysis.export')} onPress={() => void run()} loading={busy} testID="analysis-export" />
      <ThemedText variant="caption" tone="secondary">
        {t('analysis.exportNote')}
      </ThemedText>
    </View>
  );
}

/**
 * Analiz: dönemin genel bakışı ve kategoriler. Rakamlar dönemin
 * motor değerlendirmesinden gelir; kategoriye dokununca o dönemin kayıtları
 * Geçmiş'te açılır. Önceki dönemlere geri gidilebilir; geçmiş dönemde kalan
 * bütçe ve beklenen gelir gösterilmez.
 */
export default function Analysis() {
  const { space } = useTheme();
  const { profile, cycle } = useAccount();
  const [offset, setOffset] = useState(0);
  const [tab, setTab] = useState<View_>('month');
  const today = todayIn(profile.timezone);
  const anchor = cycle && offset < 0 ? periodAnchor(cycle, today, offset) : null;
  const data = useCycleView(anchor);
  const a = data.view ? analyzePeriod(data.view) : null;
  const range = a ? `${formatShortDate(a.start)} – ${formatShortDate(a.lastDay)}` : '';

  return (
    <Screen aboveTabBar testID="analysis-screen">
      <ThemedText variant="title" accessibilityRole="header">
        {t('analysis.title')}
      </ThemedText>
      {!cycle ? (
        <Banner tone="info" message={t('today.noCycle')} />
      ) : (
        <>
          <Segmented<View_>
            label={t('analysis.view')}
            value={tab}
            onChange={setTab}
            segments={[
              { value: 'month', label: t('analysis.month') },
              { value: 'categories', label: t('analysis.categories') },
            ]}
            testID="analysis-tab"
          />
          <View style={[styles.line, { gap: space[3] }]}>
            <IconButton icon="back" label={t('analysis.prev')} onPress={() => setOffset((o) => o - 1)} disabled={offset <= -MAX_PAST_PERIODS} testID="analysis-prev" />
            <ThemedText variant="label" tone="secondary" style={[styles.grow, styles.center]} accessibilityLiveRegion="polite" testID="analysis-period">
              {a ? (a.isCurrent ? t('analysis.current', { range, day: a.dayOfCycle ?? 1, len: a.lengthDays }) : t('analysis.past', { range })) : ' '}
            </ThemedText>
            <IconButton icon="forward" label={t('analysis.next')} onPress={() => setOffset((o) => Math.min(0, o + 1))} disabled={offset === 0} testID="analysis-next" />
          </View>
          <Loadable state={data} testID="analysis">
            {() =>
              data.view && a ? (
                <View style={{ gap: space[8] }}>
                  {data.view.ctx.foreignWallets.length > 0 ? (
                    <Banner
                      tone="info"
                      message={t('analysis.foreign', { currencies: [...new Set(data.view.ctx.foreignWallets.map((w) => w.currency))].sort().join(', ') })}
                      testID="analysis-foreign"
                    />
                  ) : null}
                  {tab === 'month' ? <MonthView a={a} view={data.view} /> : <CategoriesView a={a} view={data.view} />}
                  <ExportSection key={a.start} a={a} view={data.view} />
                </View>
              ) : null
            }
          </Loadable>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
  center: { textAlign: 'center' },
  stack: { flexDirection: 'column', alignItems: 'flex-start' },
  wrapLine: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  wrapLabel: { flexGrow: 1, flexShrink: 1 },
  wrapValue: { flexShrink: 1, marginStart: 'auto', textAlign: 'right' },
});
