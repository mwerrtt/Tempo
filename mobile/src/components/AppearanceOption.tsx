import { Pressable, StyleSheet, View } from 'react-native';

import { t, type MessageKey } from '../i18n';
import { useTheme } from '../theme/ThemeProvider';
import type { AppearancePreference } from '../theme/theme';
import { ThemedText } from './ThemedText';
import { ThemePreview } from './ThemePreview';

export const APPEARANCE_LABEL: Record<AppearancePreference, MessageKey> = {
  system: 'settings.appearance.system',
  light: 'settings.appearance.light',
  dark: 'settings.appearance.dark',
};

interface Props {
  value: AppearancePreference;
  selected: boolean;
  onSelect: () => void;
  divider: boolean;
}

/** Radyo grubundaki tek seçenek: önizleme, ad, açıklama ve seçim işareti. */
export function AppearanceOption({ value, selected, onSelect, divider }: Props) {
  const theme = useTheme();
  const { color, space, borderWidth, minTarget } = theme;
  const label = t(APPEARANCE_LABEL[value]);
  const hint = t(value === 'system' ? 'settings.appearance.systemHint' : 'settings.appearance.fixedHint');
  return (
    <Pressable
      onPress={onSelect}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      accessibilityHint={hint}
      testID={`appearance-${value}`}
      style={({ pressed }) => [
        styles.row,
        {
          minHeight: minTarget.android + space[5],
          gap: space[4],
          paddingVertical: space[4],
          paddingHorizontal: space[5],
          backgroundColor: pressed ? color.bg.surfaceMuted : 'transparent',
        },
        divider && { borderTopWidth: borderWidth.hairline, borderTopColor: color.border.divider },
      ]}
    >
      <ThemePreview preference={value} />
      <View style={styles.text}>
        <ThemedText variant="bodyStrong">{label}</ThemedText>
        <ThemedText variant="caption" tone="secondary">
          {hint}
        </ThemedText>
      </View>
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
        {selected && <View style={[styles.radioDot, { backgroundColor: color.text.onSelected }]} />}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  text: { flex: 1, gap: 2 },
  radio: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 8, height: 8, borderRadius: 4 },
});
