import type { CurrencyCode, WeekdayAverage } from '@tempo/financial-engine';
import { StyleSheet, View } from 'react-native';

import { locale, t } from '../../i18n';
import { money } from '../../lib/amount';
import { useTheme } from '../../theme/ThemeProvider';
import { ThemedText } from '../ThemedText';

// 5 Ocak 2026 pazartesidir.
const dayName = (w: number, style: 'short' | 'long') => new Intl.DateTimeFormat(locale, { weekday: style, timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 0, 5 + w)));

/** Haftanın günlerine göre ortalama harcama: tek renk, yalnızca en yüksek gün etiketli. */
export function WeekdayBars({ averages, currency, testID }: { averages: readonly WeekdayAverage[]; currency: CurrencyCode; testID?: string }) {
  const { color, space, radius } = useTheme();
  const max = Math.max(1, ...averages.map((a) => a.average ?? 0));
  const peak = averages.reduce((best, a) => ((a.average ?? 0) > (best.average ?? 0) ? a : best), averages[0]!);
  return (
    <View style={{ gap: space[3] }} testID={testID}>
      <ThemedText tone="secondary">{t('analysis.weekday.peak', { day: dayName(peak.weekday, 'long'), x: money(peak.average ?? 0, currency) })}</ThemedText>
      <View style={[styles.row, { gap: space[3] }]}>
        {averages.map((a) => (
          <View key={a.weekday} style={styles.column} accessible accessibilityLabel={`${dayName(a.weekday, 'long')}, ${a.average === null ? '—' : money(Math.max(0, a.average), currency)}`}>
            <View style={styles.plot}>
              <View
                style={{
                  height: `${Math.max(2, (Math.max(0, a.average ?? 0) / max) * 100)}%`,
                  backgroundColor: color.chart.barFill,
                  opacity: a.weekday === peak.weekday ? 1 : 0.45,
                  borderTopStartRadius: radius.marker,
                  borderTopEndRadius: radius.marker,
                }}
              />
            </View>
            <ThemedText variant="caption" tone={a.weekday === peak.weekday ? 'primary' : 'secondary'} style={styles.center} numberOfLines={1} maxFontSizeMultiplier={1.3}>
              {dayName(a.weekday, 'short')}
            </ThemedText>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  column: { flex: 1, gap: 6 },
  plot: { height: 96, justifyContent: 'flex-end' },
  center: { textAlign: 'center' },
});
