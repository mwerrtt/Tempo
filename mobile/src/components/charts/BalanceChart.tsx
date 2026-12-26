import type { CurrencyCode, CycleSeries, LocalDate } from '@tempo/financial-engine';
import { useState } from 'react';
import { I18nManager, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Polyline } from 'react-native-svg';

import { t } from '../../i18n';
import { money } from '../../lib/amount';
import { formatDayMonth, formatShortDate } from '../../lib/dates';
import { useStackedLayout } from '../../theme/textScale';
import { useTheme } from '../../theme/ThemeProvider';
import { ThemedText } from '../ThemedText';
import { useScrub } from './useScrub';

const W = 320;
const H = 132;
const TOP = 8;
const BOTTOM = 8;

interface Props {
  title: string;
  series: CycleSeries;
  currency: CurrencyCode;
  start: LocalDate;
  lastDay: LocalDate;
  today: LocalDate;
  testID?: string;
}

/** "Bugün" bu kadar yaklaşınca uçtaki tarih gizlenir (genişliğe oran). */
const EDGE = 0.32;

/**
 * Dönem sonu grafiği: gün sonu serbest nakit. Düz mürekkep çizgi gerçekleşen,
 * düz mavi plan, kesikli mor bu hızla tahmin. Veri yalnızca motorun
 * `cycleSeries` çıktısıdır. Alttaki tutarlar hem gösterge hem okunuştur: seçim
 * yokken dönem sonunu, gün seçilince o günü verir. Aynı değerler tabloda da var.
 */
export function BalanceChart({ title, series, currency, start, lastDay, today, testID = 'balance-chart' }: Props) {
  const { color, space, borderWidth } = useTheme();
  const stacked = useStackedLayout();
  const [table, setTable] = useState(false);
  const pts = series.points;
  const n = pts.length;
  const todayIdx = Math.max(1, pts.findIndex((p) => p.phase === 'today') + 1);
  const scrub = useScrub(n, todayIdx - 1);

  const max = Math.max(series.max, 0);
  const min = Math.min(series.min, 0);
  const span = max - min || 1;
  const x = (k: number) => {
    const v = (k / n) * W;
    return I18nManager.isRTL ? W - v : v;
  };
  const y = (v: number) => TOP + ((max - v) / span) * (H - TOP - BOTTOM);
  const fmt = (p: [number, number]) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
  const zeroY = y(0);

  const actual: [number, number][] = [[x(0), y(series.opening)]];
  for (let i = 0; i < todayIdx; i++) actual.push([x(i + 1), y(pts[i]?.actual ?? 0)]);
  const area = `M${x(0).toFixed(1)},${zeroY.toFixed(1)} L${actual.map(fmt).join(' L')} L${x(todayIdx).toFixed(1)},${zeroY.toFixed(1)} Z`;
  const plan: [number, number][] = [[x(0), y(series.opening)], ...pts.map((p, k): [number, number] => [x(k + 1), y(p.plan)])];
  const pace: [number, number][] = [];
  for (let i = todayIdx - 1; i < n; i++) {
    const v = pts[i]?.pace;
    if (v !== null && v !== undefined) pace.push([x(i + 1), y(v)]);
  }

  const now = pts[todayIdx - 1]?.actual ?? series.opening;
  const point = scrub.index === null ? null : pts[scrub.index]!;
  const signed = (v: number | null) => (v === null ? '—' : money(v, currency, { signDisplay: 'always' }));
  const row = (p: (typeof pts)[number]) =>
    t('today.tableRow', { date: formatShortDate(p.date), actual: p.actual === null ? '—' : money(p.actual, currency), plan: money(p.plan, currency), pace: p.pace === null ? '—' : money(p.pace, currency) });
  const alt = t('today.chartAlt', { now: money(now, currency), date: formatShortDate(lastDay), plan: money(series.planEnd, currency), pace: money(series.paceEnd, currency) });
  const paceValue = point ? point.pace : series.paceEnd;
  const todayLabel = `${t('today.legend.today')}, ${formatShortDate(today)}`;
  // Etiket kartın kenarından taşmasın diye uçlara yaklaşınca durur.
  const todayAt = Math.max(0.13, Math.min(0.87, todayIdx / n));

  return (
    <View style={{ gap: space[4] }} testID={testID}>
      <View style={[styles.head, { gap: space[3] }]}>
        <ThemedText variant="heading" accessibilityRole="header" style={styles.grow}>
          {title}
        </ThemedText>
        <ThemedText variant="label" tone="secondary" testID={`${testID}-date`}>
          {formatDayMonth(point ? point.date : lastDay)}
        </ThemedText>
      </View>

      <View {...scrub.handlers} {...scrub.a11y} accessibilityLabel={alt} accessibilityValue={point ? { text: row(point) } : undefined} testID={`${testID}-plot`} style={{ aspectRatio: W / H }}>
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
            <Path d={area} fill={color.chart.actual} fillOpacity={0.08} />
            <Line x1={0} x2={W} y1={zeroY} y2={zeroY} stroke={min < 0 ? color.border.control : color.chart.grid} strokeWidth={1} />
            <Polyline points={plan.map(fmt).join(' ')} fill="none" stroke={color.chart.plan} strokeWidth={2} strokeLinejoin="round" />
            <Polyline points={pace.map(fmt).join(' ')} fill="none" stroke={color.chart.pace} strokeWidth={2.25} strokeDasharray="5 4" />
            <Polyline points={actual.map(fmt).join(' ')} fill="none" stroke={color.chart.actual} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
            {point ? (
              <>
                <Line x1={x(scrub.index! + 1)} x2={x(scrub.index! + 1)} y1={0} y2={H} stroke={color.border.control} strokeWidth={1} />
                <Circle cx={x(scrub.index! + 1)} cy={y(point.plan)} r={4} fill={color.chart.plan} stroke={color.bg.surface} strokeWidth={2} />
                {point.pace !== null && point.phase === 'future' ? <Circle cx={x(scrub.index! + 1)} cy={y(point.pace)} r={4} fill={color.chart.pace} stroke={color.bg.surface} strokeWidth={2} /> : null}
                {point.actual !== null ? <Circle cx={x(scrub.index! + 1)} cy={y(point.actual)} r={4.5} fill={color.chart.actual} stroke={color.bg.surface} strokeWidth={2} /> : null}
              </>
            ) : (
              <Circle cx={x(todayIdx)} cy={y(now)} r={5} fill={color.chart.actual} stroke={color.bg.surface} strokeWidth={2} />
            )}
          </Svg>
        </View>
      </View>

      {/* "Bugün" noktanın altında durur. Büyük yazıda üç etiket sırayla dizilir ve sığmayan alt satıra
          geçer; tek satırda kalınca %200 yazıda üst üste biniyordu. */}
      <View style={[styles.axis, { columnGap: space[4] }]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden testID={`${testID}-axis`}>
        <ThemedText variant="caption" tone="secondary" style={{ opacity: !stacked && todayAt < EDGE ? 0 : 1 }}>
          {formatShortDate(start)}
        </ThemedText>
        {stacked ? (
          <ThemedText variant="caption" tone="secondary">
            {todayLabel}
          </ThemedText>
        ) : null}
        <ThemedText variant="caption" tone="secondary" style={{ opacity: !stacked && todayAt > 1 - EDGE ? 0 : 1 }}>
          {formatShortDate(lastDay)}
        </ThemedText>
        {stacked ? null : (
          <View style={[styles.today, StyleSheet.absoluteFill]}>
            <View style={{ flex: todayAt }} />
            <View style={styles.todayLabel}>
              <ThemedText variant="caption" numberOfLines={1}>
                {todayLabel}
              </ThemedText>
            </View>
            <View style={{ flex: 1 - todayAt }} />
          </View>
        )}
      </View>

      {/* Büyük yazıda tutarlar alt alta; tutar hiçbir boyutta satır ortasından bölünmez. */}
      <View style={[stacked ? styles.stack : styles.values, { gap: space[4] }]}>
        <Value kind="actual" label={point ? t('today.legend.actual') : t('today.now')} value={point ? signed(point.actual) : signed(now)} stacked={stacked} testID={`${testID}-actual`} />
        <Value kind="plan" label={t('today.planEnd')} value={signed(point ? point.plan : series.planEnd)} stacked={stacked} testID="today-at-plan" />
        <Value kind="pace" label={paceValue !== null && paceValue < 0 ? t('today.paceEndNeg') : t('today.paceEnd')} value={signed(paceValue)} stacked={stacked} testID="today-at-pace" />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: table }}
        onPress={() => setTable((v) => !v)}
        testID={`${testID}-table-toggle`}
        style={{ minHeight: 44, justifyContent: 'center', borderTopWidth: borderWidth.hairline, borderTopColor: color.border.divider, marginBottom: -space[4] }}
      >
        <ThemedText variant="label" tone="link">
          {table ? t('today.tableHide') : t('today.table')}
        </ThemedText>
      </Pressable>
      {table ? (
        <View testID={`${testID}-table`} style={{ gap: stacked ? space[4] : space[3], marginTop: space[3] }}>
          {/* Büyük yazıda dört sütun sığmaz: her gün başlıklı bir blok olur. Normal boyutta sütun
              arası boşluk var ve büyük tutar hücresi taşmak yerine küçülür (SE'de sütunlar bitişiyordu). */}
          {stacked ? null : (
            <View style={[styles.tableRow, { gap: space[3] }]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
              {(['today.table.date', 'today.table.actual', 'today.table.plan', 'today.table.pace'] as const).map((k, i) => (
                <ThemedText key={k} variant="caption" tone="secondary" style={[styles.cell, i === 0 && styles.first]}>
                  {t(k)}
                </ThemedText>
              ))}
            </View>
          )}
          {pts.map((p) => {
            const cells = [formatShortDate(p.date), p.actual === null ? '—' : money(p.actual, currency), money(p.plan, currency), p.pace === null ? '—' : money(p.pace, currency)];
            if (stacked) {
              return (
                <View key={p.date} accessible accessibilityLabel={row(p)} testID={`${testID}-row-${p.date}`}>
                  <ThemedText variant="label">{cells[0]}</ThemedText>
                  {(['today.table.actual', 'today.table.plan', 'today.table.pace'] as const).map((k, i) => (
                    <ThemedText key={k} variant="caption" style={styles.tabular}>
                      {t(k)}: {cells[i + 1]}
                    </ThemedText>
                  ))}
                </View>
              );
            }
            return (
              <View key={p.date} style={[styles.tableRow, { gap: space[3] }]} accessible accessibilityLabel={row(p)} testID={`${testID}-row-${p.date}`}>
                {cells.map((c, i) => (
                  <ThemedText key={i} variant="caption" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.cell, styles.tabular, i === 0 && styles.first]}>
                    {c}
                  </ThemedText>
                ))}
              </View>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

/** Gösterge ve değer: çizgi örneği, etiket ve tutar. Metin seri renginde yazılmaz. */
function Value({ kind, label, value, stacked, testID }: { kind: 'actual' | 'plan' | 'pace'; label: string; value: string; stacked: boolean; testID: string }) {
  const { color, space } = useTheme();
  return (
    <View style={!stacked && styles.grow} testID={testID} accessible accessibilityLabel={`${label}, ${value}`}>
      <View style={[styles.legend, { gap: space[2] }]}>
        <Svg width={16} height={10} accessible={false}>
          <Line x1={0} x2={16} y1={5} y2={5} stroke={color.chart[kind]} strokeWidth={kind === 'plan' ? 2 : 2.5} strokeDasharray={kind === 'pace' ? '5 3' : undefined} />
        </Svg>
        <ThemedText variant="caption" tone="secondary" style={styles.shrink} numberOfLines={stacked ? 2 : 1}>
          {label}
        </ThemedText>
      </View>
      <ThemedText variant="amount" adjustsFontSizeToFit numberOfLines={1} minimumFontScale={0.6}>
        {value}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'baseline' },
  grow: { flex: 1 },
  shrink: { flexShrink: 1 },
  axis: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  today: { flexDirection: 'row' },
  todayLabel: { width: 120, marginHorizontal: -60, alignItems: 'center' },
  values: { flexDirection: 'row' },
  stack: { flexDirection: 'column' },
  legend: { flexDirection: 'row', alignItems: 'center' },
  tableRow: { flexDirection: 'row' },
  cell: { flex: 1, textAlign: 'right' },
  first: { textAlign: 'left' },
  tabular: { fontVariant: ['tabular-nums'] },
});
