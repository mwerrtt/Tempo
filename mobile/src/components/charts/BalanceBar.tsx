import { StyleSheet, View } from 'react-native';

import { useTheme } from '../../theme/ThemeProvider';

/**
 * Sıfırın iki yanına açılan bakiye çubuğu: alacak sona, borç başa doğru. Ölçek
 * gruptaki en büyük bakiyedir; tutar ve yön yanındaki metinde yazar.
 */
export function BalanceBar({ value, max }: { value: number; max: number }) {
  const { color, radius } = useTheme();
  const width = `${max > 0 ? Math.max(value === 0 ? 0 : 2, (Math.abs(value) / max) * 100) : 0}%` as const;
  return (
    <View style={styles.row} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <View style={[styles.half, styles.start, { backgroundColor: color.chart.barTrack }]}>
        {value < 0 ? <View style={{ width, height: '100%', backgroundColor: color.chart.owes, borderTopStartRadius: radius.marker, borderBottomStartRadius: radius.marker }} /> : null}
      </View>
      <View style={[styles.axis, { backgroundColor: color.text.primary }]} />
      <View style={[styles.half, { backgroundColor: color.chart.barTrack }]}>
        {value > 0 ? <View style={{ width, height: '100%', backgroundColor: color.chart.owed, borderTopEndRadius: radius.marker, borderBottomEndRadius: radius.marker }} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', height: 14 },
  half: { flex: 1, height: 10, flexDirection: 'row' },
  start: { justifyContent: 'flex-end' },
  axis: { width: 2, height: 14 },
});
