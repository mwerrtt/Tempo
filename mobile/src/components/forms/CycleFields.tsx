import { View } from 'react-native';

import { PAYDAY_ADJUSTS, type PaydayAdjust } from '../../data/account';
import { t } from '../../i18n';
import { todayIn } from '../../lib/dates';
import { cycleSummary } from '../../preferences/cycleSummary';
import { useTheme } from '../../theme/ThemeProvider';
import { ThemedText } from '../ThemedText';
import { RowList } from '../ui/RowList';
import { DayPicker, RadioRow } from '../ui/Controls';
import { CycleHero } from './CycleHero';

export interface CycleDraft {
  payday: number | null;
  adjust: PaydayAdjust;
}

/** Maaş günü ızgarası, hafta sonu kuralı ve motorla hesaplanan dönem önizlemesi. */
export function CycleFields({
  value,
  onChange,
  timezone,
}: {
  value: CycleDraft;
  onChange: (next: CycleDraft) => void;
  timezone: string;
}) {
  const { space } = useTheme();
  const summary = value.payday ? cycleSummary({ payday: value.payday, adjust: value.adjust }, todayIn(timezone)) : null;

  return (
    <View style={{ gap: space[6] }}>
      <View style={{ gap: space[3] }}>
        <DayPicker
          value={value.payday}
          onChange={(payday) => onChange({ ...value, payday })}
          label={t('onboarding.cycle.title')}
        />
        <ThemedText variant="caption" tone="secondary">
          {t('onboarding.cycle.daysNote')}
        </ThemedText>
      </View>

      <View style={{ gap: space[3] }}>
        <ThemedText variant="heading" accessibilityRole="header">
          {t('onboarding.cycle.weekend')}
        </ThemedText>
        <RowList>
          <View accessibilityRole="radiogroup" accessibilityLabel={t('onboarding.cycle.weekend')}>
            {PAYDAY_ADJUSTS.map((adjust, index) => (
              <RadioRow
                key={adjust}
                label={t(`cycle.adjust.${adjust}`)}
                selected={value.adjust === adjust}
                onSelect={() => onChange({ ...value, adjust })}
                divider={index > 0}
                testID={`adjust-${adjust}`}
              />
            ))}
          </View>
        </RowList>
      </View>

      {summary ? (
        <CycleHero summary={summary} compact testID="cycle-preview" />
      ) : (
        <ThemedText tone="secondary" testID="cycle-preview-empty">
          {t('onboarding.cycle.pick')}
        </ThemedText>
      )}
    </View>
  );
}
