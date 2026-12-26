import { useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../../theme/ThemeProvider';

interface Props {
  children: ReactNode;
  /** Yerel başlık gösteriliyorsa üst güvenli alan başlığa aittir. */
  withHeader?: boolean;
  /** Sekme çubuğunun üstündeki ekran: alt güvenli alan çubuğa aittir. */
  aboveTabBar?: boolean;
  /**
   * Kenardan kenara renkli alan (Bugün). İçeriğin en üstünde durur ve onunla kayar;
   * durum çubuğunun arkası ve yukarı çekince açılan boşluk da aynı renktedir.
   */
  field?: { background: string; content: ReactNode };
  testID?: string;
  gap?: number;
  /**
   * Değişince kaydırma en üste döner (çok adımlı akışlarda yeni adım). Yoksa yeni adım
   * önceki adımın kaydırma konumunda açılır ve başlığı görünmez (iPhone SE'de görüldü).
   */
  scrollToTopKey?: string | number;
}

/** Yukarı çekildiğinde alanın üstünde görünebilecek en büyük boşluk. */
const OVERSCROLL = 800;

/** Kaydırılabilir ekran gövdesi: token zemini, yatay ekran boşluğu, klavye kaçınma. */
export function Screen({ children, withHeader = false, aboveTabBar = false, field, testID, gap, scrollToTopKey }: Props) {
  const { color, space, radius } = useTheme();
  const insets = useSafeAreaInsets();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const lastKey = useRef(scrollToTopKey);
  useEffect(() => {
    if (scrollToTopKey === lastKey.current) return;
    lastKey.current = scrollToTopKey;
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [scrollToTopKey]);
  const body = {
    paddingTop: withHeader ? space[5] : space[6],
    paddingBottom: aboveTabBar ? space[7] : insets.bottom + space[8],
    paddingHorizontal: space.screenX,
    gap: gap ?? space[7],
  };

  return (
    <View
      testID={testID ? `${testID}-frame` : undefined}
      // Başlıksız ekranlarda üst güvenli alan kaydırma alanının dışında kalır; aksi hâlde
      // kaydırılan içerik saydam durum çubuğunun yazılarının altına girer (iPhone 17 Simulator'da görüldü).
      style={[styles.fill, { backgroundColor: field?.background ?? color.bg.canvas, paddingTop: withHeader ? 0 : insets.top }]}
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
        contentContainerStyle={field ? undefined : body}
      >
        {field ? (
          <>
            <View style={[styles.overscroll, { backgroundColor: field.background }]} />
            <View
              testID={testID ? `${testID}-field` : undefined}
              style={{
                backgroundColor: field.background,
                borderBottomStartRadius: radius.hero,
                borderBottomEndRadius: radius.hero,
                paddingHorizontal: space.screenX,
                paddingTop: space[4],
                paddingBottom: space[6],
              }}
            >
              {field.content}
            </View>
            <View style={body}>{children}</View>
          </>
        ) : (
          children
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  overscroll: { position: 'absolute', top: -OVERSCROLL, start: 0, end: 0, height: OVERSCROLL },
});
