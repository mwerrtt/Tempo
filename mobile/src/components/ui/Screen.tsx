import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../../theme/ThemeProvider';

interface Props {
  children: ReactNode;
  /** Yerel başlık gösteriliyorsa üst güvenli alan başlığa aittir. */
  withHeader?: boolean;
  /** Sekme çubuğunun altında kalan içerik için ek alt boşluk (layout.scrollBottomInset). */
  aboveTabBar?: boolean;
  testID?: string;
  gap?: number;
}

/** Kaydırılabilir ekran gövdesi: token zemini, yatay ekran boşluğu, klavye kaçınma. */
export function Screen({ children, withHeader = false, aboveTabBar = false, testID, gap }: Props) {
  const { color, space, layout } = useTheme();
  const insets = useSafeAreaInsets();
  const bottom = aboveTabBar
    ? layout.tabBar.height + layout.tabBar.insetBottom + space[5] + insets.bottom
    : insets.bottom + space[8];

  return (
    <KeyboardAvoidingView
      testID={testID ? `${testID}-frame` : undefined}
      // Başlıksız ekranlarda üst güvenli alan kaydırma alanının dışında kalır; aksi hâlde
      // kaydırılan içerik saydam durum çubuğunun yazılarının altına girer (iPhone 17 Simulator'da görüldü).
      style={[styles.fill, { backgroundColor: color.bg.canvas, paddingTop: withHeader ? 0 : insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        testID={testID}
        style={{ backgroundColor: color.bg.canvas }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingTop: withHeader ? space[5] : space[6],
          paddingBottom: bottom,
          paddingHorizontal: space.screenX,
          gap: gap ?? space[6],
        }}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
