import type { ReactNode } from 'react';
import { View, type ViewProps } from 'react-native';

import { useTheme } from '../../theme/ThemeProvider';

/**
 * Yüzey: grafik, özet ve boş durum için. Listeler karta girmez, zeminde çizgiyle
 * ayrılır; kart içine kart konmaz (DESIGN_SYSTEM §6).
 */
export function Card({ children, gap, style, ...rest }: ViewProps & { children: ReactNode; gap?: number }) {
  const { color, space, radius, borderWidth, scheme } = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: color.bg.surface,
          borderRadius: radius.card,
          borderWidth: scheme === 'dark' ? borderWidth.hairline : 0,
          borderColor: color.border.divider,
          padding: space[6],
          gap: gap ?? space[4],
        },
        style,
      ]}
      {...rest}
    >
      {children}
    </View>
  );
}
