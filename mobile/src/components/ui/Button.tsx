import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '../../theme/ThemeProvider';
import { ThemedText } from '../ThemedText';

const HEIGHT = 56;

type Variant = 'primary' | 'secondary' | 'text';

interface Props {
  label: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  /** Metin düğmesi geri alınması zor bir iş yapıyorsa (silme) tehlike rengindedir. */
  danger?: boolean;
  /** İstek sürerken düğme kilitlenir ve dönen gösterge çıkar; etiket ekran okuyucu için kalır. */
  loading?: boolean;
  /** Tempo alanının üstünde: renkler temadan bağımsız olarak alanın mürekkebidir. */
  onField?: boolean;
  testID?: string;
  accessibilityHint?: string;
}

/**
 * Düğme: logonun üst çizgisi gibi hap biçiminde. Birincil dolu mürekkep, ikincil
 * çerçeveli (tempo alanında dolu beyaz), metin düğmesi bağlantı (silmede tehlike) rengindedir.
 */
export function Button({ label, onPress, variant = 'primary', disabled = false, danger = false, loading = false, onField = false, testID, accessibilityHint }: Props) {
  const { color, space, radius, borderWidth, minTarget } = useTheme();
  const inactive = disabled || loading;
  const textColor = disabled
    ? color.text.disabled
    : onField
      ? variant === 'primary'
        ? color.pace.fill
        : color.pace.ink
      : variant === 'primary'
        ? color.text.onAccent
        : variant === 'secondary'
          ? color.text.primary
          : danger
            ? color.text.danger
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
          minHeight: variant === 'text' ? minTarget.ios : HEIGHT,
          paddingHorizontal: variant === 'text' ? space[2] : space[6],
          borderRadius: radius.pill,
          // Büyük yazıda etiket iki satıra inince hap biçimi yazıya değmesin.
          paddingVertical: space[3],
          gap: space[3],
          opacity: pressed && !inactive ? 0.75 : 1,
        },
        variant === 'primary' && { backgroundColor: disabled ? color.bg.disabled : onField ? color.pace.ink : color.bg.accent },
        variant === 'secondary' && {
          borderWidth: borderWidth.control,
          borderColor: disabled ? color.bg.disabled : onField ? color.pace.fill : color.border.control,
          backgroundColor: disabled ? color.bg.disabled : onField ? color.pace.fill : 'transparent',
        },
      ]}
    >
      {loading && <ActivityIndicator color={textColor} testID={testID ? `${testID}-loading` : undefined} />}
      <View>
        <ThemedText variant="bodyStrong" style={[styles.label, { color: textColor }]}>
          {label}
        </ThemedText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  label: { textAlign: 'center' },
  base: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
});
