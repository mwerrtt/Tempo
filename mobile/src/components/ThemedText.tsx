import { Text, type TextProps } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import { HERO_MAX_SCALE } from '../theme/textScale';
import type { Palette, Theme } from '../theme/theme';

type Variant = keyof Theme['typography'];
type Tone = keyof Palette['text'];

interface Props extends TextProps {
  variant?: Variant;
  tone?: Tone;
}

/**
 * Yazı rolleri (DESIGN_SYSTEM §3). Tek başına duran tutarlarda rakamlar doğal
 * genişliktedir; alt alta karşılaştırılan tablo sütunları `tabular-nums` verir.
 */
export function ThemedText({ variant = 'body', tone = 'primary', style, ...rest }: Props) {
  const theme = useTheme();
  const maxScale = variant === 'wordmark' ? 1 : variant === 'hero' ? HERO_MAX_SCALE : theme.textScaling.max;
  return <Text maxFontSizeMultiplier={maxScale} style={[theme.typography[variant], { color: theme.color.text[tone] }, style]} {...rest} />;
}
