import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Animated, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SwingingMark } from '../../components/SwingingMark';
import { BRAND_NAME } from '../../components/TempoMark';
import { ThemedText } from '../../components/ThemedText';
import { Button } from '../../components/ui/Button';
import { t } from '../../i18n';
import { useStackedLayout } from '../../theme/textScale';
import { useTheme } from '../../theme/ThemeProvider';

/**
 * Salınım genişliğine göre zemin. Üç tempo rengi arasındaki geçiş bilerek dardır:
 * safran ile gök arasında uzun kalınca zemin hakiye dönüyordu (simülatörde görüldü).
 */
const TONE_STOPS = [0, 0.26, 0.3, 0.66, 0.7, 1];

/** Logonun küçülebileceği en az yükseklik (pt); büyük yazıda ekran kayar. */
const MARK_MIN_HEIGHT = 180;

/**
 * Karşılama: sallanan logo, marka adı ve slogan. Slogan ekranda yapılabilir:
 * sarkaç tutulunca durur, çekilince zemin hızlanan temponun renklerine döner,
 * bırakılınca sakinleşir. İki temada da aynıdır.
 */
export default function Welcome() {
  const { color, space } = useTheme();
  const insets = useSafeAreaInsets();
  const stacked = useStackedLayout();
  const router = useRouter();
  const [energy] = useState(() => new Animated.Value(0));
  const [area, setArea] = useState<{ width: number; height: number } | null>(null);
  const ink = { color: color.pace.ink };
  const { calm, fast, over } = color.pace;
  const background = energy.interpolate({ inputRange: TONE_STOPS, outputRange: [calm, calm, fast, fast, over, over], extrapolate: 'clamp' });

  return (
    <Animated.View
      testID="welcome-screen"
      style={[styles.fill, { paddingTop: insets.top, backgroundColor: background }]}
    >
      <ScrollView bounces={false} contentContainerStyle={[styles.grow, { paddingTop: space[8], paddingBottom: insets.bottom + space[5] }]}>
        <View
          style={[styles.grow, { minHeight: MARK_MIN_HEIGHT }]}
          testID="welcome-mark"
          onLayout={(e) => {
            const { width, height } = e.nativeEvent.layout;
            setArea((now) => (now && now.width === width && now.height === height ? now : { width, height }));
          }}
        >
          {area ? (
            <View style={StyleSheet.absoluteFill}>
              <SwingingMark width={area.width} height={area.height} energy={energy} />
            </View>
          ) : null}
        </View>

        <View style={{ paddingHorizontal: space.screenX, paddingTop: space[5], gap: space[8] }}>
          <View style={{ gap: space[2] }}>
            <ThemedText variant="wordmark" accessibilityRole="header" style={[ink, styles.center]}>
              {BRAND_NAME}
            </ThemedText>
            <ThemedText variant="state" style={[ink, styles.center]}>
              {t('brand.slogan')}
            </ThemedText>
          </View>
          <View key={stacked ? 'stacked' : 'row'} style={[stacked ? undefined : styles.row, { gap: space[3] }]}>
            <View style={stacked ? undefined : styles.signUp}>
              <Button onField label={t('welcome.signUp')} onPress={() => router.push('/sign-up')} testID="welcome-sign-up" />
            </View>
            <View style={stacked ? undefined : styles.signIn}>
              <Button onField label={t('welcome.signIn')} variant="secondary" onPress={() => router.push('/sign-in')} testID="welcome-sign-in" />
            </View>
          </View>
        </View>
      </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  grow: { flexGrow: 1 },
  center: { textAlign: 'center' },
  row: { flexDirection: 'row' },
  signUp: { flex: 1.25 },
  signIn: { flex: 1 },
});
