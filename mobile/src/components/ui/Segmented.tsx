import { Pressable, StyleSheet, View } from 'react-native';

import { useStackedLayout } from '../../theme/textScale';
import { useTheme } from '../../theme/ThemeProvider';
import { ThemedText } from '../ThemedText';

export interface Segment<T extends string> {
  value: T;
  label: string;
  disabled?: boolean;
}

/**
 * Bölümlü seçim (hızlı eklemede Gider, Gelir, Transfer). Ekran okuyucuda sekme grubu.
 * Büyük yazıda tek sıraya sıkışan etiketler farklı boylara küçülüyordu: iki seçenek alt
 * alta, daha fazlası ikişerli dizilir.
 */
export function Segmented<T extends string>({
  segments,
  value,
  onChange,
  label,
  testID,
}: {
  segments: readonly Segment<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  testID?: string;
}) {
  const { color, space, radius, minTarget } = useTheme();
  const stacked = useStackedLayout();
  const cell = stacked ? { flexGrow: 1, flexBasis: segments.length > 2 ? ('45%' as const) : ('100%' as const) } : styles.equal;
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={label}
      testID={testID}
      style={[styles.row, stacked && styles.wrap, { backgroundColor: color.bg.surfaceMuted, borderRadius: radius.control, padding: space[1], gap: space[1] }]}
    >
      {segments.map((s) => {
        const selected = s.value === value;
        return (
          <Pressable
            key={s.value}
            accessibilityRole="tab"
            accessibilityState={{ selected, disabled: s.disabled }}
            accessibilityLabel={s.label}
            disabled={s.disabled}
            onPress={() => onChange(s.value)}
            testID={testID ? `${testID}-${s.value}` : undefined}
            style={[
              styles.segment,
              cell,
              {
                minHeight: minTarget.ios,
                borderRadius: radius.chip,
                paddingHorizontal: space[3],
                backgroundColor: selected ? color.bg.selected : 'transparent',
              },
            ]}
          >
            {/* Yine de sığmayan etiket "Tra…" diye kesilmez, tek satırda küçülür. */}
            <ThemedText
              variant="label"
              numberOfLines={1}
              adjustsFontSizeToFit
              testID={testID ? `${testID}-${s.value}-label` : undefined}
              style={{ color: s.disabled ? color.text.disabled : selected ? color.text.onSelected : color.text.secondary }}
            >
              {s.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  wrap: { flexWrap: 'wrap' },
  equal: { flex: 1 },
  segment: { alignItems: 'center', justifyContent: 'center' },
});
