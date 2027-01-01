import { Pressable, StyleSheet, View } from 'react-native';

import { t } from '../../i18n';
import { useTheme } from '../../theme/ThemeProvider';
import { Icon, type IconName } from '../Icon';
import { ThemedText } from '../ThemedText';
import { useRowStyle } from './RowList';

/**
 * Doluluk çubuğu: `goal` birikim ve ilerleme, `spend` harcama. Çubuğun veri ucu
 * hafif yuvarlak, tabanı düzdür. `marker` (0–1) plan ya da bugün noktasıdır.
 */
export function ProgressBar({
  value,
  max,
  label,
  tone = 'goal',
  marker,
  testID,
}: {
  value: number;
  max: number;
  label: string;
  tone?: 'goal' | 'spend' | 'over';
  marker?: number;
  testID?: string;
}) {
  const { color, radius } = useTheme();
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const fill = { goal: color.chart.goal, spend: color.chart.barFill, over: color.chart.owes }[tone];
  return (
    <View testID={testID} accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max, now: value }} style={styles.track}>
      <View style={[styles.bar, { backgroundColor: color.chart.barTrack, borderRadius: radius.marker }]}>
        <View style={{ width: `${ratio * 100}%`, height: '100%', borderTopEndRadius: radius.marker, borderBottomEndRadius: radius.marker, backgroundColor: fill }} />
      </View>
      {marker !== undefined ? (
        <View style={[styles.marker, { start: `${Math.min(1, Math.max(0, marker)) * 100}%`, backgroundColor: color.text.primary }]} />
      ) : null}
    </View>
  );
}

/** Simge düğmesi: 44 pt, tuş köşeli. */
export function IconButton({
  icon,
  label,
  onPress,
  disabled = false,
  plain = false,
  onField = false,
  testID,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** Yerel başlıkta çerçeveyi iOS çizer; ikinci bir daire üst üste binmesin. */
  plain?: boolean;
  /** Tempo alanının üstünde: çerçevesiz, alanın mürekkebiyle. */
  onField?: boolean;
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
          borderRadius: radius.control,
          borderWidth: plain || onField ? 0 : borderWidth.hairline,
          borderColor: color.border.divider,
          backgroundColor: onField || plain ? 'transparent' : pressed ? color.bg.surfaceMuted : color.bg.surface,
          opacity: pressed && (plain || onField) ? 0.6 : 1,
        },
      ]}
    >
      <Icon name={icon} color={disabled ? color.text.disabled : onField ? color.pace.ink : color.text.primary} size={22} />
    </Pressable>
  );
}

/** Henüz yapılmamış seçenekler için rozet: kullanıcıya aşama adı değil "Yakında" gösterilir. */
export function SoonBadge() {
  const { color, space, radius, borderWidth } = useTheme();
  return (
    <View
      style={{
        borderWidth: borderWidth.hairline,
        borderStyle: 'dashed',
        borderColor: color.border.control,
        borderRadius: radius.chip,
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
  const rowStyle = useRowStyle();
  return (
    <Pressable
      onPress={onSelect}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled }}
      accessibilityLabel={label}
      accessibilityHint={detail}
      testID={testID}
      style={({ pressed }) => [styles.row, rowStyle(pressed, divider), { gap: space[4] }]}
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

/** Ayın günleri (1–31) için seçim ızgarası. */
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
  track: { height: 14, justifyContent: 'center' },
  bar: { height: 10, overflow: 'hidden' },
  marker: { position: 'absolute', top: 0, bottom: 0, width: 2, marginStart: -1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1, gap: 2 },
  radio: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dayCell: { flex: 1 },
});

