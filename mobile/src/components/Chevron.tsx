import { I18nManager } from 'react-native';
import Svg, { Path } from 'react-native-svg';

/** Satır sonundaki ileri işareti; sağdan sola yerleşimde aynalanır (DESIGN_SYSTEM §11). */
export function Chevron({ color, size = 16 }: { color: string; size?: number }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      accessible={false}
      style={I18nManager.isRTL ? { transform: [{ scaleX: -1 }] } : undefined}
    >
      <Path d="M6 3 l5 5 l-5 5" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
