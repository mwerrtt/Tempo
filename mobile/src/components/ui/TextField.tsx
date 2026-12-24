import { forwardRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';

import { t } from '../../i18n';
import { useTheme } from '../../theme/ThemeProvider';
import { Icon } from '../Icon';
import { ThemedText } from '../ThemedText';

interface Props extends Omit<TextInputProps, 'style'> {
  label: string;
  /** Doğrulama ya da sunucu hatası; alan kırmızı çerçeve alır ve ekran okuyucu duyurur. */
  error?: string | null;
  hint?: string;
  /** Parola alanlarında göster/gizle düğmesi. */
  secureToggle?: boolean;
  testID?: string;
}

/** Etiketli metin alanı: etiket üstte, yardım ya da hata altta (DESIGN_SYSTEM §9 form kuralları). */
export const TextField = forwardRef<TextInputInstance, Props>(function TextField(
  { label, error, hint, secureToggle = false, secureTextEntry, testID, onFocus, onBlur, ...input },
  ref,
) {
  const theme = useTheme();
  const { color, space, radius, borderWidth, typography, minTarget, textScaling } = theme;
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const borderColor = error ? color.text.danger : focused ? color.border.focus : color.border.control;

  return (
    <View style={{ gap: space[2] }}>
      <ThemedText variant="label" nativeID={testID ? `${testID}-label` : undefined}>
        {label}
      </ThemedText>
      <View
        style={[
          styles.control,
          {
            minHeight: minTarget.android,
            borderRadius: radius.control,
            borderWidth: focused || error ? borderWidth.focus : borderWidth.control,
            borderColor,
            backgroundColor: color.bg.surface,
            paddingStart: space[4],
            paddingEnd: secureToggle ? space[1] : space[4],
          },
        ]}
      >
        <TextInput
          // Yayılım en başta: aşağıdaki hesaplanan değerler (özellikle göster/gizle
          // düğmesinin yönettiği secureTextEntry) çağıranın verdiğiyle ezilmesin.
          {...input}
          ref={ref}
          testID={testID}
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          aria-invalid={Boolean(error)}
          placeholderTextColor={color.text.secondary}
          selectionColor={color.border.focus}
          maxFontSizeMultiplier={textScaling.max}
          // iOS sayı klavyesindeki "Bitti" çubuğunu React Native kendi çeviri paketinden
          // alır ve orada Türkçe yok ("Done" kalıyordu). Etiketi katalogdan veriyoruz (ADR-048).
          inputAccessoryViewButtonLabel={
            input.inputAccessoryViewButtonLabel ?? (input.returnKeyType === 'done' ? t('common.done') : undefined)
          }
          secureTextEntry={secureToggle ? !revealed : secureTextEntry}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, typography.body, { color: color.text.primary, paddingVertical: space[3] }]}
        />
        {secureToggle && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(revealed ? 'field.hidePassword' : 'field.showPassword')}
            onPress={() => setRevealed((v) => !v)}
            hitSlop={4}
            testID={testID ? `${testID}-toggle` : undefined}
            style={[styles.toggle, { width: minTarget.ios, height: minTarget.ios }]}
          >
            <Icon name={revealed ? 'eyeOff' : 'eye'} color={color.text.secondary} />
          </Pressable>
        )}
      </View>
      {error ? (
        <ThemedText variant="caption" tone="danger" accessibilityLiveRegion="polite" testID={testID ? `${testID}-error` : undefined}>
          {error}
        </ThemedText>
      ) : hint ? (
        <ThemedText variant="caption" tone="secondary">
          {hint}
        </ThemedText>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  control: { flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1 },
  toggle: { alignItems: 'center', justifyContent: 'center' },
});
