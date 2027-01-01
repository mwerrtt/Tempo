import { StyleSheet, View } from 'react-native';

import { themes, type AppearancePreference, type ColorScheme } from '../theme/theme';

const BARS = [6, 11, 4, 9] as const;

function Swatch({ scheme }: { scheme: ColorScheme }) {
  const { color, radius } = themes[scheme];
  return (
    <View style={[styles.half, { backgroundColor: color.bg.canvas }]}>
      <View style={[styles.field, { backgroundColor: color.pace.calm, borderBottomStartRadius: radius.chip, borderBottomEndRadius: radius.chip }]}>
        {BARS.map((height, i) => (
          <View key={i} style={{ width: 2.5, height, backgroundColor: color.pace.ink }} />
        ))}
      </View>
      <View style={[styles.line, { backgroundColor: color.text.primary }]} />
      <View style={[styles.line, styles.short, { backgroundColor: color.text.secondary }]} />
    </View>
  );
}

/** Görünüm seçeneğinin küçük önizlemesi; `system` iki temayı yan yana gösterir. */
export function ThemePreview({ preference }: { preference: AppearancePreference }) {
  const { radius, borderWidth, color } = themes.light;
  const schemes: ColorScheme[] = preference === 'system' ? ['light', 'dark'] : [preference];
  return (
    <View
      style={[styles.frame, { borderRadius: radius.control, borderWidth: borderWidth.hairline, borderColor: color.border.control }]}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      {schemes.map((scheme) => (
        <Swatch key={scheme} scheme={scheme} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { width: 56, height: 56, flexDirection: 'row', overflow: 'hidden' },
  half: { flex: 1, gap: 4 },
  field: { height: 28, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 2, paddingBottom: 6 },
  line: { height: 3, marginHorizontal: 5 },
  short: { marginEnd: 12 },
});
