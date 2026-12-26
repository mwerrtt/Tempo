import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { useTheme } from '../theme/ThemeProvider';

/** Marka adı çevrilmez ve büyük harfe çevrilmez (BRAND_GUIDELINES §1). */
export const BRAND_NAME = 'Tempo';

/**
 * T harfi bir sarkaçtır (design/brand/tempo-mark-*.svg): üst çizgi askı, gövde
 * kol, ucundaki daire para. Karşılama ekranında aynı şekil sallanır. Yanında yazı
 * işareti durduğu için ayrıca okunmaz.
 */
export function TempoMark({ size = 48 }: { size?: number }) {
  const { scheme, color } = useTheme();
  const letter = scheme === 'light' ? color.pace.ink : color.pace.calm;
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" accessible={false} importantForAccessibility="no-hide-descendants">
      <Rect x={4} y={3.5} width={54} height={13} rx={6.5} fill={letter} />
      <Path d="M24.97 12.43 40.33 50.44 52.39 45.58 37.03 7.57z" fill={letter} />
      <Circle cx={46.36} cy={48.01} r={12.5} fill={color.pace.fast} />
    </Svg>
  );
}
