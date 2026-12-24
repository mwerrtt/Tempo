import { Pressable, StyleSheet, View } from 'react-native';

import { t } from '../../i18n';
import { useTheme } from '../../theme/ThemeProvider';
import { Icon, type IconName } from '../Icon';
import { ThemedText } from '../ThemedText';

/**
 * Doluluk çubuğu (önizleme `.bar.lagoon`): ilerleme ve dönem günü için.
 * `onHero` koyu kahraman kartının üstünde okunur kalan ton çiftini kullanır.
 */
export function ProgressBar({
  value,
  max,
  label,
  onHero = false,
  tone = 'water',
  testID,
}: {
  value: number;
  max: number;
  label: string;
  onHero?: boolean;
  /** `water` ilerleme (birikim, dönem günü); `spend` harcama payı (önizleme `.bar`). */
  tone?: 'water' | 'spend';
  testID?: string;
}) {
  const { color, radius } = useTheme();
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max, now: value }}
      style={{ height: 8, borderRadius: radius.pill, overflow: 'hidden' }}
    >
      <View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: onHero ? color.text.onHeroMuted : color.chart.barTrack, opacity: onHero ? 0.28 : 1 },
        ]}
      />
      <View
        style={{
          width: `${ratio * 100}%`,
          height: '100%',
          borderRadius: radius.pill,
          backgroundColor: onHero ? color.chart.flow : tone === 'spend' ? color.chart.barFill : color.chart.goalWater,
        }}
      />
    </View>
  );
}

/** Yuvarlak simge düğmesi (önizleme `.icon-btn`): 44 pt, ince çerçeve. */
export function IconButton({
  icon,
  label,
  onPress,
  disabled = false,
  plain = false,
  testID,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** Yerel başlıkta çerçeveyi iOS çizer; ikinci bir daire üst üste binmesin. */
  plain?: boolean;
  testID?: string;
}) {
  const { color, radius, borderWidth, minTarget } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.center,
        {
          width: minTarget.ios,
          height: minTarget.ios,
          borderRadius: radius.pill,
          borderWidth: plain ? 0 : borderWidth.hairline,
          borderColor: color.border.divider,
          backgroundColor: pressed ? color.bg.surfaceMuted : plain ? 'transparent' : color.bg.surface,
        },
      ]}
    >
      <Icon name={icon} color={disabled ? color.text.disabled : color.text.primary} />
    </Pressable>
  );
}

/** Henüz yapılmamış seçenekler için rozet (önizleme `.proto`): kullanıcıya aşama adı değil "Yakında" gösterilir. */
export function SoonBadge() {
  const { color, space, borderWidth } = useTheme();
  return (
    <View
      style={{
        borderWidth: borderWidth.hairline,
        borderStyle: 'dashed',
        borderColor: color.border.control,
        borderRadius: 6,
        paddingHorizontal: space[2],
      }}
    >
      <ThemedText variant="caption" tone="secondary">
        {t('phase.soon')}
      </ThemedText>
    </View>
  );
}

interface RadioRowProps {
  label: string;
  detail?: string;
  selected: boolean;
  onSelect: () => void;
  divider?: boolean;
  disabled?: boolean;
  testID?: string;
}

/** Radyo grubundaki tek satır; grup kapsayıcısı `accessibilityRole="radiogroup"` taşır. */
export function RadioRow({ label, detail, selected, onSelect, divider = false, disabled = false, testID }: RadioRowProps) {
  const { color, space, borderWidth } = useTheme();
  return (
    <Pressable
      onPress={onSelect}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled }}
      accessibilityLabel={label}
      accessibilityHint={detail}
      testID={testID}
      style={({ pressed }) => [
        styles.row,
        {
          minHeight: 56,
          gap: space[4],
          paddingVertical: space[3],
          paddingHorizontal: space[5],
          backgroundColor: pressed ? color.bg.surfaceMuted : 'transparent',
        },
        divider && { borderTopWidth: borderWidth.hairline, borderTopColor: color.border.divider },
      ]}
    >
      <View
        style={[
          styles.radio,
          {
            borderWidth: borderWidth.selected,
            borderColor: selected ? color.bg.selected : color.border.control,
            backgroundColor: selected ? color.bg.selected : 'transparent',
          },
        ]}
      >
        {selected && <View style={[styles.dot, { backgroundColor: color.text.onSelected }]} />}
      </View>
      <View style={styles.grow}>
        <ThemedText variant="body" tone={disabled ? 'disabled' : 'primary'}>
          {label}
        </ThemedText>
        {detail ? (
          <ThemedText variant="caption" tone="secondary">
            {detail}
          </ThemedText>
        ) : null}
      </View>
    </Pressable>
  );
}

const DAYS_IN_MONTH = 31;

/** Ayın günleri (1–31) için seçim ızgarası (önizleme onboarding `.ob-days`). */
export function DayPicker({ value, onChange, label, testIDPrefix = 'payday' }: { value: number | null; onChange: (day: number) => void; label: string; testIDPrefix?: string }) {
  const { color, space, radius, minTarget } = useTheme();
  // Yedişerli satırlar ve esnek hücreler: hücreler satırı eşit paylaşır, sağda boşluk kalmaz;
  // 375 pt genişlikte (iPhone SE) hücre ≈ 44 pt olur. Yüzde genişlik 41 pt'ye düşüyordu.
  const weeks = Array.from({ length: Math.ceil(DAYS_IN_MONTH / 7) }, (_, w) =>
    Array.from({ length: 7 }, (_, i) => w * 7 + i + 1),
  );
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ gap: space[2] }}>
      {weeks.map((week) => (
        <View key={week[0]} style={[styles.row, { gap: space[2] }]}>
          {week.map((day) => {
            if (day > DAYS_IN_MONTH) {
              return <View key={day} style={styles.dayCell} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden />;
            }
            const selected = value === day;
            return (
              <Pressable
                key={day}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                accessibilityLabel={t('onboarding.cycle.dayLabel', { day })}
                onPress={() => onChange(day)}
                testID={`${testIDPrefix}-${day}`}
                style={({ pressed }) => [
                  styles.center,
                  styles.dayCell,
                  {
                    minHeight: minTarget.ios,
                    borderRadius: radius.chip,
                    backgroundColor: selected ? color.bg.selected : pressed ? color.border.divider : color.bg.surfaceMuted,
                  },
                ]}
              >
                <ThemedText variant="label" style={{ color: selected ? color.text.onSelected : color.text.primary, fontVariant: ['tabular-nums'] }}>
                  {day}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1, gap: 2 },
  radio: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dayCell: { flex: 1 },
});

