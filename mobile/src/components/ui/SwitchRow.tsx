import { StyleSheet, Switch, View } from 'react-native';

import { useTheme } from '../../theme/ThemeProvider';
import { ThemedText } from '../ThemedText';

/** Açma/kapama satırı: etiket, açıklama ve yerel anahtar; tüm satır tek erişilebilir öğe. */
export function SwitchRow({
  label,
  detail,
  value,
  onChange,
  disabled = false,
  divider = false,
  testID,
}: {
  label: string;
  detail?: string;
  value: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  divider?: boolean;
  testID?: string;
}) {
  const { color, space, borderWidth } = useTheme();
  return (
    <View
      style={[
        styles.row,
        { minHeight: 56, paddingVertical: space[3], paddingHorizontal: space[5], gap: space[4] },
        divider && { borderTopWidth: borderWidth.hairline, borderTopColor: color.border.divider },
      ]}
    >
      <View style={styles.grow} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <ThemedText variant="body" tone={disabled ? 'disabled' : 'primary'}>
          {label}
        </ThemedText>
        {detail ? (
          <ThemedText variant="caption" tone="secondary">
            {detail}
          </ThemedText>
        ) : null}
      </View>
      <Switch
        accessibilityLabel={label}
        accessibilityHint={detail}
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ true: color.bg.selected, false: color.border.control }}
        testID={testID}
        // RN iOS anahtarı kendini satırın üstüne hizalar (alignSelf: flex-start).
        style={styles.switch}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1, gap: 2 },
  switch: { alignSelf: 'center' },
});
