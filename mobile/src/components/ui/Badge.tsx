import { View } from 'react-native';

import { useTheme } from '../../theme/ThemeProvider';
import { ThemedText } from '../ThemedText';

export type BadgeTone = 'ok' | 'warn' | 'bad' | 'neutral' | 'info';

/** Küçük durum etiketi (önizleme `.badge`): renk tek başına anlam taşımaz, metin her zaman var. */
export function Badge({ label, tone = 'neutral', testID }: { label: string; tone?: BadgeTone; testID?: string }) {
  const { color, space, radius } = useTheme();
  const palette = {
    ok: { bg: color.bg.successSoft, fg: color.text.onSuccessSoft },
    warn: { bg: color.bg.warningSoft, fg: color.text.onWarningSoft },
    bad: { bg: color.bg.dangerSoft, fg: color.text.onDangerSoft },
    info: { bg: color.bg.highlight, fg: color.text.onHighlight },
    neutral: { bg: color.bg.surfaceMuted, fg: color.text.primary },
  }[tone];
  return (
    <View testID={testID} style={{ alignSelf: 'flex-start', backgroundColor: palette.bg, borderRadius: radius.chip, paddingHorizontal: space[2], paddingVertical: 2 }}>
      <ThemedText variant="caption" style={{ color: palette.fg }}>
        {label}
      </ThemedText>
    </View>
  );
}
