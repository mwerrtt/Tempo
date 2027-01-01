import { StyleSheet, View } from 'react-native';

import { useStackedLayout } from '../../theme/textScale';
import { useTheme } from '../../theme/ThemeProvider';
import { ThemedText } from '../ThemedText';

export type SplitTone = 'fixed' | 'variable' | 'discretionary' | 'rest';

export interface SplitPart {
  key: string;
  label: string;
  amount: number;
  /** Ekranda gösterilen tutar metni. */
  value: string;
  tone: SplitTone;
}

/**
 * Bütünün parçaları tek çubukta: dilimler arasında 2 pt boşluk, altında renk
 * örneği, ad ve tutarla gösterge. Eksi ya da sıfır parça çubukta yer kaplamaz ama
 * göstergede tutarıyla durur. Renk parçaya aittir; sıralama değişince değişmez.
 */
export function SplitBar({ parts, label, testID }: { parts: readonly SplitPart[]; label: string; testID?: string }) {
  const { color, space, radius } = useTheme();
  const stacked = useStackedLayout();
  const fill: Record<SplitTone, string> = { fixed: color.chart.fixed, variable: color.chart.variable, discretionary: color.chart.discretionary, rest: color.chart.barTrack };
  const drawn = parts.filter((p) => p.amount > 0);
  return (
    <View style={{ gap: space[4] }} testID={testID}>
      <View style={[styles.bar, { borderRadius: radius.marker }]} accessible accessibilityRole="image" accessibilityLabel={`${label}. ${parts.map((p) => `${p.label} ${p.value}`).join(', ')}`}>
        {drawn.length === 0 ? <View style={[styles.grow, { backgroundColor: color.chart.barTrack }]} /> : null}
        {drawn.map((p) => (
          <View key={p.key} style={{ flexGrow: p.amount, flexBasis: 0, minWidth: 3, backgroundColor: fill[p.tone] }} />
        ))}
      </View>
      <View style={{ gap: space[3] }}>
        {parts.map((p) => (
          <View key={p.key} style={[styles.row, { gap: space[3] }]} accessible accessibilityLabel={`${p.label}, ${p.value}`} testID={testID ? `${testID}-${p.key}` : undefined}>
            <View style={[styles.swatch, { backgroundColor: fill[p.tone] }, p.tone === 'rest' && { borderWidth: 1, borderColor: color.border.control }]} />
            <View style={[styles.grow, stacked ? null : styles.line, { columnGap: space[3] }]}>
              <ThemedText style={!stacked && styles.grow}>{p.label}</ThemedText>
              <ThemedText variant="amount" testID={testID ? `${testID}-${p.key}-value` : undefined}>
                {p.value}
              </ThemedText>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { height: 28, flexDirection: 'row', gap: 2, overflow: 'hidden' },
  grow: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  line: { flexDirection: 'row', alignItems: 'center' },
  swatch: { width: 12, height: 12, borderRadius: 3 },
});
