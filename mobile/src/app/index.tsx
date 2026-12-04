import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { APPEARANCE_LABEL } from '../components/AppearanceOption';
import { Chevron } from '../components/Chevron';
import { BRAND_NAME, TempoMark } from '../components/TempoMark';
import { ThemedText } from '../components/ThemedText';
import { t } from '../i18n';
import { useAppearancePreference, useTheme } from '../theme/ThemeProvider';

/**
 * Uygulama girişi. Onboarding ve Bugün ekranı Faz 2–3'te buraya gelir; o zamana
 * kadar yalnızca marka ve çalışan ayarlar gösterilir (sahte özellik yok).
 */
export default function Home() {
  const theme = useTheme();
  const { color, space, radius, borderWidth, minTarget } = theme;
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [preference] = useAppearancePreference();
  const appearanceTitle = t('settings.appearance.title');
  const appearanceValue = t(APPEARANCE_LABEL[preference]);

  return (
    <ScrollView
      style={{ backgroundColor: color.bg.canvas }}
      contentContainerStyle={{
        paddingTop: insets.top + space[9],
        paddingBottom: insets.bottom + space[8],
        paddingHorizontal: theme.space.screenX,
        gap: space[9],
      }}
    >
      <View style={[styles.brand, { gap: space[4] }]}>
        <TempoMark size={64} />
        <View style={{ gap: space[2] }}>
          <ThemedText variant="title" accessibilityRole="header">
            {BRAND_NAME}
          </ThemedText>
          <ThemedText tone="secondary">{t('brand.slogan')}</ThemedText>
        </View>
      </View>

      <View style={{ gap: space[3] }}>
        <ThemedText variant="heading" accessibilityRole="header">
          {t('home.settings')}
        </ThemedText>
        <View
          style={{
            backgroundColor: color.bg.surface,
            borderRadius: radius.card,
            borderWidth: borderWidth.hairline,
            borderColor: color.border.divider,
            overflow: 'hidden',
          }}
        >
          {/* Link asChild kullanılmaz: Slot, Pressable'ın işlev biçimli style'ını düşürür (simülatörde görüldü). */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${appearanceTitle}, ${appearanceValue}`}
            testID="open-appearance"
            onPress={() => router.push('/settings/appearance')}
            style={({ pressed }) => [
              styles.row,
              {
                minHeight: minTarget.android + space[3],
                paddingHorizontal: space[5],
                gap: space[3],
                backgroundColor: pressed ? color.bg.surfaceMuted : 'transparent',
              },
            ]}
          >
            <ThemedText variant="bodyStrong" style={styles.grow}>
              {appearanceTitle}
            </ThemedText>
            <ThemedText tone="secondary">{appearanceValue}</ThemedText>
            <Chevron color={color.text.secondary} />
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  brand: { alignItems: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
});
