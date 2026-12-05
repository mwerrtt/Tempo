import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '../../theme/ThemeProvider';
import { ThemedText } from '../ThemedText';

export interface Segment<T extends string> {
  value: T;
  label: string;
  disabled?: boolean;
}

/** Bölümlü seçim (önizleme hızlı ekleme: Gider · Gelir · Transfer). Ekran okuyucuda sekme grubu. */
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
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={label}
      testID={testID}
      style={[styles.row, { backgroundColor: color.bg.surfaceMuted, borderRadius: radius.control, padding: space[1], gap: space[1] }]}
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
              {
                minHeight: minTarget.ios,
                borderRadius: radius.control - 2,
                paddingHorizontal: space[3],
                backgroundColor: selected ? color.bg.selected : 'transparent',
              },
            ]}
          >
            {/* Büyük yazı boyutunda "Transfer" "Tra…" diye kesiliyordu: etiket tek satırda küçülerek sığar. */}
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
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
