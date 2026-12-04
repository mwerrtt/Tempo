import { StyleSheet, View } from 'react-native';

import { useTheme } from '../../theme/ThemeProvider';
import { Icon, type IconName } from '../Icon';
import { ThemedText } from '../ThemedText';

export type BannerTone = 'bad' | 'warn' | 'ok' | 'info';

interface Props {
  tone: BannerTone;
  title?: string;
  message: string;
  testID?: string;
}

const ICON: Record<BannerTone, IconName> = { bad: 'alert', warn: 'alert', ok: 'check', info: 'info' };

/**
 * Satır içi durum bildirimi (önizleme `.banner`). Hata ve uyarılar ekran
 * okuyucuya hemen duyurulur; renk tek başına anlam taşımaz, simge ve metin de var.
 */
export function Banner({ tone, title, message, testID }: Props) {
  const { color, space, radius } = useTheme();
  const palette = {
    bad: { bg: color.bg.dangerSoft, fg: color.text.onDangerSoft },
    warn: { bg: color.bg.warningSoft, fg: color.text.onWarningSoft },
    ok: { bg: color.bg.successSoft, fg: color.text.onSuccessSoft },
    info: { bg: color.bg.highlight, fg: color.text.onHighlight },
  }[tone];
  const urgent = tone === 'bad' || tone === 'warn';

  return (
    <View
      testID={testID}
      accessible
      accessibilityRole={urgent ? 'alert' : 'text'}
      accessibilityLiveRegion={urgent ? 'assertive' : 'polite'}
      style={[styles.row, { backgroundColor: palette.bg, borderRadius: radius.control, padding: space[4], gap: space[3] }]}
    >
      <Icon name={ICON[tone]} color={palette.fg} size={18} />
      <View style={styles.text}>
        {title ? (
          <ThemedText variant="bodyStrong" style={{ color: palette.fg }}>
            {title}
          </ThemedText>
        ) : null}
        <ThemedText variant="label" style={{ color: palette.fg }}>
          {message}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  text: { flex: 1, gap: 2 },
});
