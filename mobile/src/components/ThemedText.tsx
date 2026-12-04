import { Text, type TextProps } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import type { Palette, Theme } from '../theme/theme';

type Variant = keyof Theme['typography'];
type Tone = keyof Palette['text'];

/** Tutar gösteren rollerde rakamlar sabit genişlikte (DESIGN_SYSTEM §5). */
const NUMERIC: ReadonlySet<Variant> = new Set<Variant>(['display', 'amount']);

interface Props extends TextProps {
  variant?: Variant;
  tone?: Tone;
}

export function ThemedText({ variant = 'body', tone = 'primary', style, ...rest }: Props) {
  const theme = useTheme();
  return (
    <Text
      maxFontSizeMultiplier={theme.textScaling.max}
      style={[
        theme.typography[variant],
        { color: theme.color.text[tone] },
        NUMERIC.has(variant) && { fontVariant: ['tabular-nums'] },
        style,
      ]}
      {...rest}
    />
  );
}
