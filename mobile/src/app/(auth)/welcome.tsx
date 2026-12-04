import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BRAND_NAME, TempoMark } from '../../components/TempoMark';
import { ThemedText } from '../../components/ThemedText';
import { Button } from '../../components/ui/Button';
import { supabaseConfig } from '../../config';
import { t } from '../../i18n';
import { useTheme } from '../../theme/ThemeProvider';

/** Karşılama: marka, tek cümlelik değer önerisi, kayıt ve giriş. */
export default function Welcome() {
  const { color, space } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const local = supabaseConfig.ok && supabaseConfig.config.isLocal;

  return (
    <View
      testID="welcome-screen"
      style={[
        styles.fill,
        {
          backgroundColor: color.bg.canvas,
          paddingTop: insets.top + space[10],
          paddingBottom: insets.bottom + space[6],
          paddingHorizontal: space.screenX,
        },
      ]}
    >
      <View style={[styles.fill, { gap: space[5] }]}>
        <TempoMark size={72} />
        <View style={{ gap: space[3] }}>
          <ThemedText variant="display" accessibilityRole="header">
            {BRAND_NAME}
          </ThemedText>
          <ThemedText variant="heading">{t('brand.slogan')}</ThemedText>
          <ThemedText tone="secondary">{t('welcome.body')}</ThemedText>
        </View>
      </View>
      <View style={{ gap: space[3] }}>
        <Button label={t('welcome.signUp')} onPress={() => router.push('/sign-up')} testID="welcome-sign-up" />
        <Button label={t('welcome.signIn')} variant="secondary" onPress={() => router.push('/sign-in')} testID="welcome-sign-in" />
        {local ? (
          <ThemedText variant="caption" tone="secondary" style={styles.center}>
            {t('welcome.localServer')}
          </ThemedText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 }, center: { textAlign: 'center' } });
