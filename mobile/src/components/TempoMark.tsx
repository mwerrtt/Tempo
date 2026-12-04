import Svg, { Circle, Path } from 'react-native-svg';

import { useTheme } from '../theme/ThemeProvider';

/** Marka adı çevrilmez ve büyük harfe çevrilmez (BRAND_GUIDELINES §1). */
export const BRAND_NAME = 'Tempo';

const WAVE_TOP = 'M6 40 q7 -6 14 0 t14 0 t14 0 t14 0';
const WAVE_BOTTOM = 'M6 52 q7 -6 14 0 t14 0 t14 0 t14 0';

/**
 * Ay ve iki dalga (design/brand/tempo-mark-*.svg). Renkler temadan gelir;
 * yanında yazı işareti durduğu için ekran okuyucuya ayrıca okunmaz.
 */
export function TempoMark({ size = 48 }: { size?: number }) {
  const { scheme, color } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" accessible={false} importantForAccessibility="no-hide-descendants">
      <Circle cx={42} cy={20} r={10} fill={color.bg.accent} />
      <Path d={WAVE_TOP} fill="none" stroke={scheme === 'light' ? color.bg.hero : color.text.primary} strokeWidth={4.5} strokeLinecap="round" />
      <Path d={WAVE_BOTTOM} fill="none" stroke={color.chart.goalWater} strokeWidth={4.5} strokeLinecap="round" />
    </Svg>
  );
}
