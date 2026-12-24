import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useAccount } from '../../../auth/AuthProvider';
import { Loadable } from '../../../components/finance/Loadable';
import { ThemedText } from '../../../components/ThemedText';
import { Banner } from '../../../components/ui/Banner';
import { Button } from '../../../components/ui/Button';
import { IconButton, ProgressBar } from '../../../components/ui/Controls';
import { Row, RowList } from '../../../components/ui/RowList';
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

function Card({ children, onPress, accessibilityLabel, accessibilityHint, testID }: { children: React.ReactNode; onPress?: () => void; accessibilityLabel?: string; accessibilityHint?: string; testID?: string }) {
  const { color, space, radius, borderWidth } = useTheme();
  const style = { backgroundColor: color.bg.surface, borderRadius: radius.card, borderWidth: borderWidth.hairline, borderColor: color.border.divider, padding: space[5], gap: space[1] };
  if (!onPress) {
    return (
      <View style={style} testID={testID} accessible accessibilityLabel={accessibilityLabel}>
        {children}
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      testID={testID}
      style={({ pressed }) => [style, pressed && { backgroundColor: color.bg.surfaceMuted }]}
    >
      {children}
    </Pressable>
  );
}

/** Plan karşısında gerçekleşen (önizleme `an.row.*`): etiket, "yapılan / plan · %" ve harcama çubuğu. */
function PlanRow({ label, done, planned, currency, divider, testID }: { label: string; done: number; planned: number; currency: string; divider?: boolean; testID: string }) {
  const { color, space, borderWidth } = useTheme();
  const stacked = useStackedLayout();
  const p = percentOf(done, planned);
  const text = planned > 0 ? t('analysis.ofPlan', { done: money(done, currency), planned: money(planned, currency), p }) : t('analysis.noPlan', { done: money(done, currency) });
  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel={`${label}, ${text}`}
      style={[
        { paddingVertical: space[3], paddingHorizontal: space[5], gap: space[2] },
        divider && { borderTopWidth: borderWidth.hairline, borderTopColor: color.border.divider },
      ]}
    >
      {/* Etiket doğal genişliğinde: flex: 1 (taban 0) iken uzun tutar etiketi sıfır genişliğe itiyor,
          %200 yazıda "Sabit ödemeler" hiç görünmüyordu. Büyük yazıda alt alta, aksi hâlde sığmazsa tutar alta iner. */}
      <View style={[stacked ? styles.stack : styles.wrapLine, { columnGap: space[3], rowGap: 2 }]} testID={`${testID}-line`}>
        <ThemedText variant="bodyStrong" style={!stacked && styles.wrapLabel} testID={`${testID}-label`}>
          {label}
        </ThemedText>
        <ThemedText variant="label" tone="secondary" style={!stacked && styles.wrapValue} testID={`${testID}-value`}>
          {text}
        </ThemedText>
      </View>
      <ProgressBar value={Math.max(0, done)} max={Math.max(planned, done, 1)} label={text} tone="spend" />
    </View>
  );
}

function MonthView({ a, view }: { a: PeriodAnalysis; view: CycleView }) {
  const { space } = useTheme();
  const router = useRouter();
  const { currency } = view;
  const range = { from: a.start, to: a.lastDay };
  return (
    <>
      <Card
        onPress={() => router.push({ pathname: '/history', params: { kind: 'income', ...range } })}
        accessibilityLabel={`${t('analysis.income')}, ${money(a.receivedIncome, currency)}`}
        accessibilityHint={t('analysis.openIncome')}
        testID="analysis-income"
      >
        <ThemedText variant="label" tone="secondary">
          {t('analysis.income')}
        </ThemedText>
        <ThemedText variant="title" testID="analysis-income-amount">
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
      </Card>

      <View style={{ gap: space[2] }}>
        <RowList>
          <PlanRow label={t('analysis.row.fixed')} done={a.commitmentsPaid} planned={a.commitmentsTotal} currency={currency} testID="analysis-fixed" />
          <PlanRow label={t('analysis.row.free')} done={a.spent} planned={Math.max(0, a.pool)} currency={currency} divider testID="analysis-free" />
        </RowList>
        <ThemedText variant="caption" tone="secondary" style={{ paddingHorizontal: space[2] }} testID="analysis-split">
          {t('analysis.split', { v: money(a.split.variable, currency), d: money(a.split.discretionary, currency), e: money(a.split.exempt, currency) })}
        </ThemedText>
      </View>

      <Card accessibilityLabel={`${t('analysis.kept')}, ${money(a.kept, currency)}. ${t('analysis.keptNote')}`} testID="analysis-kept">
        <ThemedText variant="label" tone="secondary">
          {t('analysis.kept')}
        </ThemedText>
        <ThemedText variant="title" testID="analysis-kept-amount">
          {money(a.kept, currency)}
        </ThemedText>
        <ThemedText variant="caption" tone="secondary">
          {t('analysis.keptNote')}
        </ThemedText>
      </Card>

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
  const { color, space, borderWidth } = useTheme();
  const stacked = useStackedLayout();
  const router = useRouter();
  const { currency, categories } = view;
  const name = (id: string) => categoryLabel(categories.find((c) => c.id === id));
  const open = (categoryId: string) => router.push({ pathname: '/history', params: { categoryId, from: a.start, to: a.lastDay } });

  if (a.categories.length === 0 && a.fixed.length === 0) {
    return <EmptyState icon="chart" title={t('analysis.empty')} body={t('analysis.emptyBody')} testID="analysis-categories-empty" />;
  }
  return (
    <>
      <Card accessibilityLabel={`${t('analysis.judgedTotal')}, ${money(a.categoriesTotal, currency)}`} testID="analysis-judged">
        <ThemedText variant="label" tone="secondary">
          {t('analysis.judgedTotal')}
        </ThemedText>
        <ThemedText variant="title" testID="analysis-judged-amount">
          {money(a.categoriesTotal, currency)}
        </ThemedText>
      </Card>

      {a.categories.length > 0 ? (
        <RowList testID="analysis-category-list">
          {a.categories.map((c, i) => {
            const label = name(c.categoryId);
            const share = shareText(c.shareBp);
            return (
              <Pressable
                key={c.categoryId}
                onPress={() => open(c.categoryId)}
                accessibilityRole="button"
                accessibilityLabel={t('analysis.categoryA11y', { name: label, amount: money(c.amount, currency), x: share })}
                testID={`analysis-category-${c.categoryId}`}
                style={({ pressed }) => [
                  { paddingVertical: space[3], paddingHorizontal: space[5], gap: space[2], backgroundColor: pressed ? color.bg.surfaceMuted : 'transparent' },
                  i > 0 && { borderTopWidth: borderWidth.hairline, borderTopColor: color.border.divider },
                ]}
              >
                {/* Büyük yazıda ad tek başına üst satırda; tutar ve pay yanında kalınca ad "Çoc/uk…" diye bölünüyordu. */}
                <View style={[stacked ? styles.stack : styles.line, { gap: stacked ? 2 : space[3] }]} testID={`analysis-category-${c.categoryId}-line`}>
                  <ThemedText variant="bodyStrong" style={!stacked && styles.grow} numberOfLines={stacked ? 3 : 2} testID={`analysis-category-${c.categoryId}-name`}>
                    {label}
                  </ThemedText>
                  <View style={[styles.line, { gap: space[3] }]}>
                    <ThemedText variant="amount">{money(c.amount, currency)}</ThemedText>
                    <ThemedText variant="caption" tone="secondary" testID={`analysis-category-${c.categoryId}-share`}>
                      {t('analysis.share', { x: share })}
                    </ThemedText>
                  </View>
                </View>
                <ProgressBar value={c.shareBp} max={10_000} label={t('analysis.share', { x: share })} tone="spend" />
              </Pressable>
            );
          })}
        </RowList>
      ) : null}

      {a.netRefunds.length > 0 ? (
        <ThemedText variant="caption" tone="secondary" style={{ paddingHorizontal: space[2] }} testID="analysis-net-refunds">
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
      <ThemedText variant="caption" tone="secondary" style={{ paddingHorizontal: space[2] }}>
        {t('analysis.exportNote')}
      </ThemedText>
    </View>
  );
}

/**
 * Analiz (önizleme "Aylık genel bakış" ve "Kategoriler"). Rakamlar dönemin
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
      <ThemedText variant="heading" accessibilityRole="header">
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
                <View style={{ gap: space[5] }}>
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
