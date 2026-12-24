import { addMonthsClamped, daysInMonth, eachDay, makeDate, parseLocalDate, weekday, type LocalDate } from '@tempo/financial-engine';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { locale, t } from '../../i18n';
import { useTheme } from '../../theme/ThemeProvider';
import { ThemedText } from '../ThemedText';
import { IconButton } from '../ui/Controls';

/** Ayın ilk günü; ay gezintisi hep bu tarihle yapılır. */
export const firstOfMonth = (d: LocalDate): LocalDate => {
  const p = parseLocalDate(d);
  return makeDate(p.year, p.month, 1);
};

const monthTitle = (first: LocalDate) =>
  new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${first}T00:00:00Z`));

// 5 Ocak 2026 pazartesidir; hafta pazartesi başlar.
const WEEKDAYS = Array.from({ length: 7 }, (_, i) =>
  new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 0, 5 + i))),
);

/** Ay başlığı, önceki/sonraki ay düğmeleri ve pazartesi başlayan gün ızgarası. */
export function MonthGrid({
  month,
  onMonthChange,
  renderDay,
  testID,
}: {
  month: LocalDate;
  onMonthChange: (first: LocalDate) => void;
  renderDay: (date: LocalDate, day: number) => ReactNode;
  testID?: string;
}) {
  const { space } = useTheme();
  const { year, month: m } = parseLocalDate(month);
  const days = eachDay(month, addMonthsClamped(month, 1));
  // weekday(): 0 pazartesi … 6 pazar.
  const lead = weekday(month);
  const cells: (LocalDate | null)[] = [...Array<null>(lead).fill(null), ...days];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  return (
    <View style={{ gap: space[2] }} testID={testID}>
      <View style={styles.row}>
        <IconButton icon="back" label={t('date.prevMonth')} onPress={() => onMonthChange(addMonthsClamped(month, -1))} testID={testID ? `${testID}-prev` : undefined} />
        <ThemedText variant="bodyStrong" style={styles.title} accessibilityRole="header" testID={testID ? `${testID}-title` : undefined}>
          {monthTitle(month)}
        </ThemedText>
        <IconButton icon="forward" label={t('date.nextMonth')} onPress={() => onMonthChange(addMonthsClamped(month, 1))} testID={testID ? `${testID}-next` : undefined} />
      </View>
      <View style={styles.row} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {WEEKDAYS.map((w) => (
          <ThemedText key={w} variant="caption" tone="secondary" style={styles.weekday} numberOfLines={1} maxFontSizeMultiplier={1.3}>
            {w}
          </ThemedText>
        ))}
      </View>
      {weeks.map((week, i) => (
        <View key={`${year}-${m}-${i}`} style={styles.row}>
          {week.map((d, j) => (
            <View key={d ?? `empty-${j}`} style={styles.cell}>
              {d ? renderDay(d, parseLocalDate(d).day) : null}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

export const monthLength = (first: LocalDate) => {
  const p = parseLocalDate(first);
  return daysInMonth(p.year, p.month);
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1, textAlign: 'center' },
  weekday: { flex: 1, textAlign: 'center' },
  cell: { flex: 1, alignItems: 'stretch' },
});
