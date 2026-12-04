import { View } from 'react-native';

import { t } from '../../i18n';
import { formatDayMonth } from '../../lib/dates';
import type { CycleSummary } from '../../preferences/cycleSummary';
import { useTheme } from '../../theme/ThemeProvider';
import { ThemedText } from '../ThemedText';
import { ProgressBar } from '../ui/Controls';

/**
 * Maaş dönemi kartı (önizleme `.hero`). Yalnızca motorun hesapladığı tarih ve
 * gün sayılarını gösterir; harcanabilir tutar gibi henüz hesaplanamayan bir
 * rakam içermez.
 */
export function CycleHero({ summary, compact = false, testID }: { summary: CycleSummary; compact?: boolean; testID?: string }) {
  const { color, space, radius } = useTheme();
  const range = t('today.cycleRange', { start: formatDayMonth(summary.start), end: formatDayMonth(summary.lastDay) });
  const headline =
    summary.daysToPayday === 1 ? t('today.paydayTomorrow') : t('today.payday', { n: summary.daysToPayday });

  return (
    <View
      testID={testID}
      style={{
        backgroundColor: color.bg.hero,
        borderRadius: radius.hero,
        paddingTop: space[5],
        paddingHorizontal: space[5],
        paddingBottom: space[4],
        gap: space[2],
      }}
    >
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
      <View style={{ gap: space[2], marginTop: space[3] }}>
        <ProgressBar
          onHero
          value={summary.day}
          max={summary.lengthDays}
          label={t('today.cycleProgress', { day: summary.day, length: summary.lengthDays })}
        />
        <ThemedText variant="caption" style={{ color: color.text.onHeroMuted }}>
          {t('today.cycleDay', { day: summary.day, length: summary.lengthDays })}
        </ThemedText>
      </View>
    </View>
  );
}
