import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppearanceOption } from '../../../components/AppearanceOption';
import { ThemedText } from '../../../components/ThemedText';
import { Banner } from '../../../components/ui/Banner';
import { t } from '../../../i18n';
import { useAppearancePreference, useAppearanceSaveFailed, useTheme } from '../../../theme/ThemeProvider';
import { APPEARANCE_PREFERENCES } from '../../../theme/theme';

/** Ayarlar › Görünüm: system | light | dark radyo grubu, her seçenek önizlemeli (DESIGN_SYSTEM §2). */
export default function AppearanceScreen() {
  const theme = useTheme();
  const { color, space, radius, borderWidth } = theme;
  const insets = useSafeAreaInsets();
  const [preference, setPreference] = useAppearancePreference();
  const saveFailed = useAppearanceSaveFailed();

  return (
    <ScrollView
      style={{ backgroundColor: color.bg.canvas }}
      contentContainerStyle={{
        paddingTop: space[5],
        paddingBottom: insets.bottom + space[8],
        paddingHorizontal: theme.space.screenX,
        gap: space[4],
      }}
      testID="appearance-screen"
    >
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t('settings.appearance.title')}
        style={{
          backgroundColor: color.bg.surface,
          borderRadius: radius.card,
          borderWidth: borderWidth.hairline,
          borderColor: color.border.divider,
          overflow: 'hidden',
        }}
      >
        {APPEARANCE_PREFERENCES.map((value, index) => (
          <AppearanceOption
            key={value}
            value={value}
            selected={preference === value}
            onSelect={() => setPreference(value)}
            divider={index > 0}
          />
        ))}
      </View>
      {saveFailed ? <Banner tone="warn" message={t('settings.appearance.saveFailed')} testID="appearance-save-failed" /> : null}
      <ThemedText variant="caption" tone="secondary" style={{ paddingHorizontal: space[2] }}>
        {t('settings.appearance.note')}
      </ThemedText>
    </ScrollView>
  );
}
