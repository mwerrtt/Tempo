import { StyleSheet, View } from 'react-native';

import { useTheme } from '../../theme/ThemeProvider';

const STEPS = 10;
/** İlk basamağın boyu, en yükseğe oranla. */
const FIRST = 0.22;
/** Küçük boyutta genişlik / yükseklik oranı. */
const RATIO = 1.9;

/**
 * Hedef basamakları: soldan sağa yükselen on çubuk, her biri hedefin onda biri.
 * Dolu kısım birikim yüzdesidir; yarım basamak tabandan dolar. Yüzde her zaman
 * yanında metin olarak yazar. `wide` verilince bulunduğu genişliğe yayılır.
 */
export function GoalSteps({ percent, height = 56, wide = false }: { percent: number; height?: number; wide?: boolean }) {
  const { color, radius } = useTheme();
  const level = Math.max(0, Math.min(100, percent)) / 10;
  const corner = wide ? radius.chip / 2 : 2;
  return (
    <View
      style={[styles.steps, { height, gap: wide ? 6 : 3 }, wide ? null : { width: Math.round(height * RATIO) }]}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      {Array.from({ length: STEPS }, (_, i) => {
        const filled = Math.max(0, Math.min(1, level - i));
        return (
          <View
            key={i}
            style={[styles.step, { height: height * (FIRST + ((1 - FIRST) * i) / (STEPS - 1)), borderRadius: corner, backgroundColor: color.chart.barTrack }]}
          >
            <View style={{ height: `${filled * 100}%`, backgroundColor: color.chart.goal }} />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  steps: { flexDirection: 'row', alignItems: 'flex-end' },
  step: { flex: 1, overflow: 'hidden', justifyContent: 'flex-end' },
});
