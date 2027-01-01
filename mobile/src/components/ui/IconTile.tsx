import { View } from 'react-native';

import { useTheme } from '../../theme/ThemeProvider';
import { Icon, type IconName } from '../Icon';

/** Liste satırının başındaki simge karosu (kategori, cüzdan). Anlamı yanındaki metin taşır. */
export function IconTile({ icon, size = 40 }: { icon: IconName; size?: number }) {
  const { color, radius } = useTheme();
  return (
    <View
      style={{ width: size, height: size, borderRadius: radius.control, backgroundColor: color.bg.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}
      importantForAccessibility="no-hide-descendants"
    >
      <Icon name={icon} color={color.text.primary} size={size * 0.55} strokeWidth={1.8} />
    </View>
  );
}
