import type { CurrencyCode, CycleSeries, LocalDate } from '@tempo/financial-engine';
import { useState } from 'react';
import { I18nManager, Pressable, StyleSheet, View } from 'react-native';
import Svg, { ClipPath, Defs, Line, Path, Polyline, Rect, Circle, G } from 'react-native-svg';

import { t } from '../../i18n';
import { money } from '../../lib/amount';
import { formatShortDate } from '../../lib/dates';
import { useStackedLayout } from '../../theme/textScale';
import { useTheme } from '../../theme/ThemeProvider';
import { ThemedText } from '../ThemedText';

const W = 320;
const H = 116;
const TOP = 10;
const BOTTOM = 8;

interface Props {
  series: CycleSeries;
  currency: CurrencyCode;
  start: LocalDate;
  lastDay: LocalDate;
  today: LocalDate;
  /** Şu anki serbest nakit (bugünkü noktanın gerçek değeri). */
  testID?: string;
}

/**
 * Gelgit grafiği (önizleme `tideChart`): dolgu = gerçek serbest nakit, düz çizgi = plan,
 * kesikli = bu hızla tahmin; sıfırın altı ayrı renkte. Veri yalnızca motorun
 * `cycleSeries` çıktısıdır; iki uç arasında çizgi uydurulmaz. Grafik ekran okuyucuya
 * özetle anlatılır, gün gün değerler ayrıca açılabilir tabloda verilir.
 */
export function TideChart({ series, currency, start, lastDay, today, testID = 'tide-chart' }: Props) {
  const { color, space } = useTheme();
  const stacked = useStackedLayout();
  const [table, setTable] = useState(false);
  const pts = series.points;
  const n = pts.length;
  const max = Math.max(series.max, 0);
  const min = Math.min(series.min, 0);
  const span = max - min || 1;
  const rtl = I18nManager.isRTL;
  const x = (k: number) => {
    const v = (k / n) * W;
    return rtl ? W - v : v;
  };
  const y = (v: number) => TOP + ((max - v) / span) * (H - TOP - BOTTOM);
  const floor = H - BOTTOM;
  const todayIdx = Math.max(1, pts.findIndex((p) => p.phase === 'today') + 1);
  const fmt = (p: [number, number]) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;

  const actual: [number, number][] = [[x(0), y(series.opening)]];
  for (let i = 0; i < todayIdx; i++) actual.push([x(i + 1), y(pts[i]?.actual ?? 0)]);
  const area = `M${x(0).toFixed(1)},${floor} L${actual.map(fmt).join(' L')} L${x(todayIdx).toFixed(1)},${floor} Z`;
  const plan: [number, number][] = [[x(0), y(series.opening)], ...pts.map((p, k): [number, number] => [x(k + 1), y(p.plan)])];
  const pace: [number, number][] = [];
  for (let i = todayIdx - 1; i < n; i++) {
    const v = pts[i]?.pace;
    if (v !== null && v !== undefined) pace.push([x(i + 1), y(v)]);
  }
  const zeroY = y(0);
  const nowValue = pts[todayIdx - 1]?.actual ?? series.opening;
  const alt = t('today.chartAlt', {
    now: money(nowValue, currency),
    date: formatShortDate(lastDay),
    plan: money(series.planEnd, currency),
    pace: money(series.paceEnd, currency),
  });

  return (
    <View style={{ gap: space[2] }} testID={testID}>
      <View style={{ aspectRatio: W / H }} accessible accessibilityRole="image" accessibilityLabel={alt}>
        <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
          <Defs>
            <ClipPath id="below-zero">
              <Rect x={0} y={zeroY} width={W} height={Math.max(0, H - zeroY)} />
            </ClipPath>
          </Defs>
          <Path d={area} fill={color.chart.flow} />
          {min < 0 ? <Line x1={0} x2={W} y1={zeroY} y2={zeroY} stroke={color.text.onHeroMuted} strokeWidth={1} strokeDasharray="2 3" /> : null}
          <Polyline points={plan.map(fmt).join(' ')} fill="none" stroke={color.chart.plan} strokeWidth={2} strokeLinejoin="round" />
          <Polyline points={pace.map(fmt).join(' ')} fill="none" stroke={color.chart.pace} strokeWidth={2.5} strokeDasharray="6 4" strokeLinecap="round" />
          {min < 0 ? (
            <G clipPath="url(#below-zero)">
              <Polyline points={pace.map(fmt).join(' ')} fill="none" stroke={color.chart.negative} strokeWidth={2.5} strokeDasharray="6 4" strokeLinecap="round" />
            </G>
          ) : null}
          <Line x1={x(todayIdx)} x2={x(todayIdx)} y1={2} y2={floor} stroke={color.text.onHero} strokeWidth={1.5} />
          <Circle cx={x(todayIdx)} cy={y(nowValue)} r={4} fill={color.text.onHero} />
        </Svg>
      </View>

      {/* Sığmayan etiket alt satıra geçer; tek satırda kalınca %200 yazıda üst üste biniyordu. */}
      <View style={[styles.axis, { columnGap: space[3] }]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden testID={`${testID}-axis`}>
        <ThemedText variant="caption" style={{ color: color.text.onHeroMuted }}>
          {formatShortDate(start)}
        </ThemedText>
        <ThemedText variant="caption" style={{ color: color.text.onHeroMuted }}>
          {t('today.legend.today')} · {formatShortDate(today)}
        </ThemedText>
        <ThemedText variant="caption" style={{ color: color.text.onHeroMuted }}>
          {formatShortDate(lastDay)}
          {min < 0 ? ` · ${money(0, currency, { trimZeroFraction: true })} ┄` : ''}
        </ThemedText>
      </View>

      <View style={[styles.legend, { gap: space[4] }]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <LegendItem label={t('today.legend.actual')} kind="area" />
        <LegendItem label={t('today.legend.plan')} kind="plan" />
        <LegendItem label={t('today.legend.pace')} kind="pace" />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: table }}
        onPress={() => setTable((v) => !v)}
        testID={`${testID}-table-toggle`}
        style={{ minHeight: 44, justifyContent: 'center' }}
      >
        <ThemedText variant="label" style={{ color: color.text.onHero, textDecorationLine: 'underline' }}>
          {table ? t('today.tableHide') : t('today.table')}
        </ThemedText>
      </Pressable>
      {table ? (
        <View testID={`${testID}-table`} style={{ gap: stacked ? space[3] : space[1] }}>
          {/* Büyük yazıda dört sütun sığmaz: her gün başlıklı bir blok olur. Normal boyutta sütun
              arası boşluk var ve büyük tutar hücresi taşmak yerine küçülür (SE'de sütunlar bitişiyordu). */}
          {stacked ? null : (
            <View style={[styles.tableRow, { gap: space[2] }]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
              {(['today.table.date', 'today.table.actual', 'today.table.plan', 'today.table.pace'] as const).map((k, i) => (
                <ThemedText key={k} variant="caption" style={[styles.cell, i === 0 && styles.first, { color: color.text.onHeroMuted }]}>
                  {t(k)}
                </ThemedText>
              ))}
            </View>
          )}
          {pts.map((p) => {
            const cells = [
              formatShortDate(p.date),
              p.actual === null ? '—' : money(p.actual, currency),
              money(p.plan, currency),
              p.pace === null ? '—' : money(p.pace, currency),
            ];
            const a11y = t('today.tableRow', { date: cells[0]!, actual: cells[1]!, plan: cells[2]!, pace: cells[3]! });
            if (stacked) {
              return (
                <View key={p.date} accessible accessibilityLabel={a11y} testID={`${testID}-row-${p.date}`}>
                  <ThemedText variant="label" style={{ color: color.text.onHero }}>
                    {cells[0]}
                  </ThemedText>
                  {(['today.table.actual', 'today.table.plan', 'today.table.pace'] as const).map((k, i) => (
                    <ThemedText key={k} variant="caption" style={{ color: color.text.onHero, fontVariant: ['tabular-nums'] }}>
                      {t(k)}: {cells[i + 1]}
                    </ThemedText>
                  ))}
                </View>
              );
            }
            return (
              <View key={p.date} style={[styles.tableRow, { gap: space[2] }]} accessible accessibilityLabel={a11y} testID={`${testID}-row-${p.date}`}>
                {cells.map((c, i) => (
                  <ThemedText
                    key={i}
                    variant="caption"
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.7}
                    style={[styles.cell, i === 0 && styles.first, { color: color.text.onHero, fontVariant: ['tabular-nums'] }]}
                  >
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

function LegendItem({ label, kind }: { label: string; kind: 'area' | 'plan' | 'pace' }) {
  const { color, space } = useTheme();
  return (
    <View style={[styles.legendItem, { gap: space[1] }]}>
      <Svg width={18} height={10}>
        {kind === 'area' ? <Rect width={16} height={10} rx={2} fill={color.chart.flow} /> : null}
        {kind === 'plan' ? <Line x1={0} x2={18} y1={5} y2={5} stroke={color.chart.plan} strokeWidth={2} /> : null}
        {kind === 'pace' ? <Line x1={0} x2={18} y1={5} y2={5} stroke={color.chart.pace} strokeWidth={2.5} strokeDasharray="5 3" /> : null}
      </Svg>
      <ThemedText variant="caption" style={{ color: color.text.onHero }}>
        {label}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  axis: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  legend: { flexDirection: 'row', flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', alignItems: 'center' },
  tableRow: { flexDirection: 'row' },
  cell: { flex: 1, textAlign: 'right' },
  first: { textAlign: 'left' },
});
