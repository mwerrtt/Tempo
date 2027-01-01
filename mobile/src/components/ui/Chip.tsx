import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '../../theme/ThemeProvider';
import { Icon, type IconName } from '../Icon';
import { ThemedText } from '../ThemedText';

/**
 * Seçilebilir çip; kategori seçiminde simgeli. `role` radyo grubunda "radio",
 * çoklu filtrede "checkbox" olur; seçili durum renk dışında da bildirilir.
 */
export function Chip({
  label,
  selected,
  onPress,
  role = 'radio',
  hint,
  icon,
  testID,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  role?: 'radio' | 'checkbox';
  hint?: string;
  icon?: IconName;
  testID?: string;
}) {
  const { color, space, radius, minTarget, borderWidth } = useTheme();
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      accessibilityHint={hint}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.chip,
        {
          minHeight: minTarget.ios,
          paddingHorizontal: space[4],
          borderRadius: radius.chip,
          gap: space[2],
          borderWidth: borderWidth.hairline,
          borderColor: selected ? color.bg.selected : color.border.control,
          backgroundColor: selected ? color.bg.selected : pressed ? color.bg.surfaceMuted : color.bg.surface,
        },
      ]}
    >
      {icon ? <Icon name={icon} size={18} color={selected ? color.text.onSelected : color.text.primary} strokeWidth={1.8} /> : null}
      <ThemedText variant="label" numberOfLines={1} style={{ color: selected ? color.text.onSelected : color.text.primary }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

/** Çipleri satır satır saran kapsayıcı. */
export function ChipGroup({ label, children, role = 'radiogroup' }: { label: string; children: ReactNode; role?: 'radiogroup' | 'none' }) {
  const { space } = useTheme();
  return (
    <View accessibilityRole={role === 'radiogroup' ? 'radiogroup' : undefined} accessibilityLabel={label} style={[styles.wrap, { gap: space[2] }]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
});
