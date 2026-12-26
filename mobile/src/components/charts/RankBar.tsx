import { View } from 'react-native';

import { useTheme } from '../../theme/ThemeProvider';

/** Sıralı listede tek renkli çubuk: en büyük satır tam genişlik. Tutar satır metnindedir. */
export function RankBar({ value, max }: { value: number; max: number }) {
  const { color, radius } = useTheme();
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <View
      style={{ height: 8, width: `${Math.max(1, ratio * 100)}%`, backgroundColor: color.chart.barFill, borderTopEndRadius: radius.marker, borderBottomEndRadius: radius.marker }}
      importantForAccessibility="no-hide-descendants"
    />
  );
}
