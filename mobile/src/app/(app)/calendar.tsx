import { addDays, compareDates, type LocalDate, type PlannedKind } from '@tempo/financial-engine';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useAccount } from '../../auth/AuthProvider';
import { describeRow } from '../../components/finance/describe';
import { Loadable } from '../../components/finance/Loadable';
import { firstOfMonth, MonthGrid } from '../../components/finance/MonthGrid';
import { ThemedText } from '../../components/ThemedText';
import { Badge } from '../../components/ui/Badge';
import { Banner } from '../../components/ui/Banner';
import { Row, RowList } from '../../components/ui/RowList';
import { Screen } from '../../components/ui/Screen';
import { buildFinancialCalendar } from '../../data/calendarView';
import { useCycleView, type CycleView } from '../../data/hooks';
import { t, type MessageKey } from '../../i18n';
import { money } from '../../lib/amount';
import { formatLongDate, formatShortDate } from '../../lib/dates';
import { useTheme } from '../../theme/ThemeProvider';

type Marker = 'bill' | 'savings' | 'payday' | 'receivable';
const MARKER: Partial<Record<PlannedKind, Marker>> = { payday: 'payday', income: 'payday', savings: 'savings', receivable: 'receivable' };
const markerOf = (k: PlannedKind): Marker => MARKER[k] ?? 'bill';
const MARKERS: readonly Marker[] = ['payday', 'bill', 'savings', 'receivable'];

function Dot({ marker }: { marker: Marker }) {
  const { color } = useTheme();
  // Şekil de ayırt eder: gelir yuvarlak, fatura kare, birikim çubuk, alacak içi boş.
  const shape = {
    payday: { borderRadius: 4, backgroundColor: color.marker.payday },
    bill: { borderRadius: 1, backgroundColor: color.marker.bill },
    savings: { borderRadius: 1, height: 3, backgroundColor: color.marker.savings },
    receivable: { borderRadius: 4, borderWidth: 1.5, borderColor: color.marker.receivable },
  }[marker];
  return <View style={[styles.dot, shape]} />;
}

function CalendarBody({ view }: { view: CycleView }) {
  const { color, space, radius, minTarget } = useTheme();
  const router = useRouter();
  const { cycle } = useAccount();
  const { currency, today, wallets, categories, ctx } = view;
  const cal = useMemo(() => buildFinancialCalendar(view, cycle!, view.installmentPurchases), [view, cycle]);
  const [selected, setSelected] = useState<LocalDate>(today);
  const [month, setMonth] = useState(firstOfMonth(today));
  const day = cal.days.get(selected);
  const inNext = compareDates(selected, cal.cycleEnd) >= 0;
  const rows = ctx.activeRows.filter((r) => r.occurredOn === selected);

  return (
    <>
      <View style={[styles.summary, { gap: space[5] }]}>
        <View style={styles.fill}>
          <ThemedText variant="caption" tone="secondary">
            {t('calendar.cycleEnd', { date: formatShortDate(addDays(cal.cycleEnd, -1)) })}
          </ThemedText>
          <ThemedText variant="amount" testID="calendar-cash-end">
            {cal.cashAtEnd === null ? '—' : money(cal.cashAtEnd, currency)}
          </ThemedText>
        </View>
        <View style={styles.fill}>
          <ThemedText variant="caption" tone="secondary">
            {t('calendar.bills')}
          </ThemedText>
          <ThemedText variant="amount" testID="calendar-bills">
            {money(cal.billsRemaining, currency)}
          </ThemedText>
        </View>
      </View>

      <MonthGrid
        month={month}
        onMonthChange={setMonth}
        testID="calendar-month"
        renderDay={(d, n) => {
          const info = cal.days.get(d);
          const cash = info?.projectedCashEnd ?? null;
          const level = cash === null ? 0 : Math.max(0, Math.min(1, cash / cal.peak));
          const markers = MARKERS.filter((m) => info?.planned.some((p) => markerOf(p.kind) === m));
          const isSelected = d === selected;
          const label = [
            formatLongDate(d),
            cash !== null ? t('calendar.cashEnd', { x: money(cash, currency) }) : null,
            ...(info?.planned.map((p) => `${t(`calendar.kind.${p.kind}`)}: ${p.label} ${money(p.amount, currency)}`) ?? []),
          ];
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={label.filter(Boolean).join('. ')}
              accessibilityState={{ selected: isSelected }}
              onPress={() => setSelected(d)}
              testID={`calendar-day-${d}`}
              style={[
                styles.cell,
                {
                  minHeight: minTarget.android,
                  margin: 1.5,
                  borderRadius: radius.chip,
                  backgroundColor: info ? color.bg.surface : 'transparent',
                  borderWidth: isSelected ? 2 : d === today ? 1.5 : 0,
                  borderColor: isSelected ? color.calendar.selected : color.calendar.today,
                },
              ]}
            >
              <ThemedText variant="label" tone={info ? 'primary' : 'secondary'} maxFontSizeMultiplier={1.3} style={d === today && styles.bold}>
                {n}
              </ThemedText>
              <View style={styles.dots}>
                {markers.map((m) => (
                  <Dot key={m} marker={m} />
                ))}
              </View>
              {/* Gün sonu nakit: dönemin en yüksek gününe göre genişlik. */}
              <View style={styles.cashTrack}>
                {level > 0 ? <View style={{ width: `${Math.max(4, level * 100)}%`, height: '100%', borderRadius: 1.5, backgroundColor: color.calendar.cash }} /> : null}
              </View>
            </Pressable>
          );
        }}
      />
      <View style={[styles.legend, { gap: space[3] }]}>
        {MARKERS.map((m) => (
          <View key={m} style={[styles.legendItem, { gap: space[1] }]}>
            <Dot marker={m} />
            <ThemedText variant="caption" tone="secondary">
              {t(`calendar.legend.${m}`)}
            </ThemedText>
          </View>
        ))}
        <View style={[styles.legendItem, { gap: space[1] }]}>
          <View style={[styles.cashSwatch, { backgroundColor: color.calendar.cash }]} />
          <ThemedText variant="caption" tone="secondary">
            {t('calendar.legend.cash')}
          </ThemedText>
        </View>
      </View>

      <View style={{ gap: space[3] }} accessibilityLiveRegion="polite" testID="calendar-selected">
        <ThemedText variant="heading" accessibilityRole="header">
          {formatLongDate(selected)}
        </ThemedText>
        {day?.projectedCashEnd != null ? (
          <ThemedText tone={day.projectedCashEnd < 0 ? 'danger' : 'secondary'} testID="calendar-selected-cash">
            {t('calendar.cashEnd', { x: money(day.projectedCashEnd, currency) })}
          </ThemedText>
        ) : null}
        {!day ? (
          <ThemedText tone="secondary">{t('calendar.outside')}</ThemedText>
        ) : (
          <>
            <RowList>
              {rows.map((r, i) => {
                const d = describeRow(r, wallets, categories);
                return <Row key={r.id} label={d.title} detail={t('calendar.recorded')} value={d.amountText} divider={i > 0} onPress={() => router.push(`/transaction/${r.id}`)} testID={`calendar-tx-${r.id}`} />;
              })}
              {day.planned.map((p, i) => (
                <Row
                  key={p.id}
                  label={p.label || t(`calendar.kind.${p.kind}`)}
                  detail={`${t(`calendar.kind.${p.kind}` as MessageKey)}${p.certain ? '' : `, ${t('calendar.uncertain')}`}`}
                  value={`${p.direction === 'in' ? '+' : '−'}${money(p.amount, currency)}`}
                  divider={i > 0 || rows.length > 0}
                  testID={`calendar-item-${p.id}`}
                />
              ))}
              {rows.length + day.planned.length === 0 ? <Row label={t('calendar.empty')} /> : null}
            </RowList>
            {day.phase === 'future' && !inNext && cal.dailyEstimate > 0 ? (
              <ThemedText variant="caption" tone="secondary">
                {t('calendar.estimate', { x: money(cal.dailyEstimate, currency) })}
              </ThemedText>
            ) : null}
            {inNext ? <Badge label={t('calendar.nextCycle')} tone="info" testID="calendar-next" /> : null}
          </>
        )}
      </View>
      {cal.cashAtEnd === null ? <Banner tone="info" message={t('calendar.noCash')} /> : null}
    </>
  );
}

/** Finansal takvim: gerçekleşen kayıtlar, bilinen vadeler ve gün sonu nakit tahmini. */
export default function CalendarScreen() {
  const data = useCycleView();
  return (
    <Screen withHeader testID="calendar-screen">
      <Loadable state={data} testID="calendar">
        {() => (data.view ? <CalendarBody view={data.view} /> : <Banner tone="info" message={t('today.noCycle')} />)}
      </Loadable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', flexWrap: 'wrap' },
  fill: { flex: 1, minWidth: 120 },
  cell: { alignItems: 'center', justifyContent: 'space-between', paddingTop: 4, paddingBottom: 5 },
  cashTrack: { alignSelf: 'stretch', height: 3, marginHorizontal: 6 },
  cashSwatch: { width: 14, height: 3, borderRadius: 1.5 },
  bold: { textDecorationLine: 'underline' },
  dots: { flexDirection: 'row', gap: 2, height: 8, alignItems: 'center' },
  dot: { width: 7, height: 7 },
  legend: { flexDirection: 'row', flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', alignItems: 'center' },
});
