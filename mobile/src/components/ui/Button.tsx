import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '../../theme/ThemeProvider';
import { ThemedText } from '../ThemedText';

type Variant = 'primary' | 'secondary' | 'text';

interface Props {
  label: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  /** İstek sürerken düğme kilitlenir ve dönen gösterge çıkar; etiket ekran okuyucu için kalır. */
  loading?: boolean;
  testID?: string;
  accessibilityHint?: string;
}

/**
 * Gelgit düğmesi (önizleme `.btn`): hap biçimi, en az 48 pt yükseklik.
 * Birincil dolgu vurgu rengindedir; ikincil çerçeveli, metin düğmesi bağlantı rengindedir.
 */
export function Button({ label, onPress, variant = 'primary', disabled = false, loading = false, testID, accessibilityHint }: Props) {
  const { color, space, radius, borderWidth, minTarget } = useTheme();
  const inactive = disabled || loading;
  const textColor = disabled
    ? color.text.disabled
    : variant === 'primary'
      ? color.text.onAccent
      : color.text.link;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.base,
        {
          minHeight: variant === 'text' ? minTarget.ios : minTarget.android,
          paddingHorizontal: variant === 'text' ? space[2] : space[6],
          borderRadius: radius.pill,
          gap: space[3],
          opacity: pressed && !inactive ? 0.85 : 1,
        },
        variant === 'primary' && { backgroundColor: disabled ? color.bg.disabled : color.bg.accent },
        variant === 'secondary' && {
          borderWidth: borderWidth.control,
          borderColor: disabled ? color.bg.disabled : color.border.control,
          backgroundColor: disabled ? color.bg.disabled : 'transparent',
        },
      ]}
    >
      {loading && <ActivityIndicator color={textColor} testID={testID ? `${testID}-loading` : undefined} />}
      <View>
        <ThemedText variant="bodyStrong" style={{ color: textColor }}>
          {label}
        </ThemedText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
});
