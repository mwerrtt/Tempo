import { View } from 'react-native';

import { t } from '../../i18n';
import { formatDayMonth } from '../../lib/dates';
import type { CycleSummary } from '../../preferences/cycleSummary';
import { useTheme } from '../../theme/ThemeProvider';
import { ThemedText } from '../ThemedText';

/** Her gün bir çubuk: geçen günler dolu, bugün uzun ve parlak, kalanlar soluk. */
function CycleBeats({ day, length, label }: { day: number; length: number; label: string }) {
  const { color, radius } = useTheme();
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: length, now: day }}
      style={{ height: 32, flexDirection: 'row', alignItems: 'flex-end', gap: 3 }}
    >
      {Array.from({ length }, (_, i) => {
        const today = i + 1 === day;
        const past = i + 1 < day;
        return (
          <View
            key={i}
            style={{
              flex: 1,
              height: today ? 32 : 18,
              borderTopStartRadius: radius.marker,
              borderTopEndRadius: radius.marker,
              backgroundColor: today ? color.pace.fast : past ? color.pace.calm : color.text.onHeroMuted,
              opacity: today || past ? 1 : 0.3,
            }}
          />
        );
      })}
    </View>
  );
}

/**
 * Maaş dönemi kartı. Yalnızca motorun hesapladığı tarih ve gün sayılarını
 * gösterir; harcanabilir tutar gibi henüz hesaplanamayan bir rakam içermez.
 */
export function CycleHero({ summary, compact = false, testID }: { summary: CycleSummary; compact?: boolean; testID?: string }) {
  const { color, space, radius } = useTheme();
  const range = t('today.cycleRange', { start: formatDayMonth(summary.start), end: formatDayMonth(summary.lastDay) });
  const headline = summary.daysToPayday === 1 ? t('today.paydayTomorrow') : t('today.payday', { n: summary.daysToPayday });

  return (
    <View testID={testID} style={{ backgroundColor: color.bg.hero, borderRadius: radius.card, padding: space[6], gap: space[2] }}>
      <ThemedText variant="label" style={{ color: color.text.onHeroMuted }}>
        {compact ? t('onboarding.cycle.result') : t('today.cycleTitle')}
      </ThemedText>
      {compact ? (
        <ThemedText variant="title" style={{ color: color.text.onHero }} testID={testID ? `${testID}-range` : undefined}>
          {t('onboarding.cycle.range', { range, n: summary.lengthDays })}
        </ThemedText>
      ) : (
        <>
          <ThemedText variant="display" style={{ color: color.text.onHero }} testID={testID ? `${testID}-payday` : undefined}>
            {headline}
          </ThemedText>
          <ThemedText style={{ color: color.text.onHeroMuted }} testID={testID ? `${testID}-range` : undefined}>
            {range}
          </ThemedText>
        </>
      )}
      <View style={{ gap: space[3], marginTop: space[4] }}>
        <CycleBeats day={summary.day} length={summary.lengthDays} label={t('today.cycleProgress', { day: summary.day, length: summary.lengthDays })} />
        <ThemedText variant="caption" style={{ color: color.text.onHeroMuted }}>
          {t('today.cycleDay', { day: summary.day, length: summary.lengthDays })}
        </ThemedText>
      </View>
    </View>
  );
}
