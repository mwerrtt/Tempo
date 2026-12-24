import { useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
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
  /**
   * Değişince kaydırma en üste döner (çok adımlı akışlarda yeni adım). Yoksa yeni adım
   * önceki adımın kaydırma konumunda açılır ve başlığı görünmez (iPhone SE'de görüldü).
   */
  scrollToTopKey?: string | number;
}

/** Kaydırılabilir ekran gövdesi: token zemini, yatay ekran boşluğu, klavye kaçınma. */
export function Screen({ children, withHeader = false, aboveTabBar = false, testID, gap, scrollToTopKey }: Props) {
  const { color, space, layout } = useTheme();
  const insets = useSafeAreaInsets();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const lastKey = useRef(scrollToTopKey);
  useEffect(() => {
    if (scrollToTopKey === lastKey.current) return;
    lastKey.current = scrollToTopKey;
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [scrollToTopKey]);
  const bottom = aboveTabBar
    ? layout.tabBar.height + layout.tabBar.insetBottom + space[5] + insets.bottom
    : insets.bottom + space[8];

  return (
    <View
      testID={testID ? `${testID}-frame` : undefined}
      // Başlıksız ekranlarda üst güvenli alan kaydırma alanının dışında kalır; aksi hâlde
      // kaydırılan içerik saydam durum çubuğunun yazılarının altına girer (iPhone 17 Simulator'da görüldü).
      style={[styles.fill, { backgroundColor: color.bg.canvas, paddingTop: withHeader ? 0 : insets.top }]}
    >
      <ScrollView
        ref={scroll}
        testID={testID}
        style={{ backgroundColor: color.bg.canvas }}
        // Klavye kaçınma iOS'un kendi içerik boşluğu ayarıyla: KeyboardAvoidingView konumunu üst
        // öğeye göre ölçtüğü için yerel başlıklı ekranlarda başlık yüksekliği kadar eksik boşluk
        // bırakıyor, odaklanan alan klavyenin altında kalıyordu (iPhone 17 Simulator, Yeni cüzdan).
        automaticallyAdjustKeyboardInsets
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
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
