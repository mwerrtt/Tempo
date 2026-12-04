import { StyleSheet, View } from 'react-native';

import { themes, type AppearancePreference, type ColorScheme } from '../theme/theme';

function Swatch({ scheme }: { scheme: ColorScheme }) {
  const { color, radius } = themes[scheme];
  return (
    <View style={[styles.half, { backgroundColor: color.bg.canvas }]}>
      <View style={[styles.hero, { backgroundColor: color.bg.hero, borderRadius: radius.marker }]} />
      <View style={[styles.line, { backgroundColor: color.bg.surface, borderRadius: radius.marker }]} />
      <View style={[styles.dot, { backgroundColor: color.bg.accent }]} />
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
  frame: { width: 52, height: 52, flexDirection: 'row', overflow: 'hidden' },
  half: { flex: 1, paddingTop: 8, paddingHorizontal: 5, gap: 4 },
  hero: { height: 14 },
  line: { height: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
