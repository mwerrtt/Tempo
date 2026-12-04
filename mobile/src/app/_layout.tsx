import { Nunito_700Bold, Nunito_800ExtraBold } from '@expo-google-fonts/nunito';
import { Onest_400Regular, Onest_500Medium, Onest_600SemiBold } from '@expo-google-fonts/onest';
import { useFonts, type FontSource } from 'expo-font';
import { Stack, ThemeProvider as NavigationThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useMemo } from 'react';

import { applyNativeAppearance, readAppearancePreference } from '../appearance/storage';
import { t } from '../i18n';
import { navigationTheme, stackScreenOptions } from '../theme/navigation';
import { ThemeProvider, useTheme } from '../theme/ThemeProvider';
import type { fontFaces } from '../theme/tokens.generated';

// Açılış ekranı yazı yüzleri yüklenene kadar kalır; ilk kare doğru yazı ve temayla çizilir.
SplashScreen.preventAutoHideAsync().catch(() => {});

// Tercih, bileşen ağacı çizilmeden önce eşzamanlı okunur (ADR-026: yanıp sönme yok).
const initialPreference = readAppearancePreference();
applyNativeAppearance(initialPreference);

/** Token'ların kullandığı her yazı yüzü burada olmalı; eksik ya da fazla anahtar derlemeyi kırar. */
const FONT_SOURCES: Record<(typeof fontFaces)[number], FontSource> = {
  Nunito_700Bold,
  Nunito_800ExtraBold,
  Onest_400Regular,
  Onest_500Medium,
  Onest_600SemiBold,
};

export default function RootLayout() {
  const [loaded, error] = useFonts(FONT_SOURCES);

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync().catch(() => {});
  }, [loaded, error]);

  if (!loaded && !error) return null;
  return (
    <ThemeProvider initialPreference={initialPreference}>
      <Navigation />
    </ThemeProvider>
  );
}

function Navigation() {
  const theme = useTheme();
  const navTheme = useMemo(() => navigationTheme(theme), [theme]);
  const screenOptions = useMemo(() => stackScreenOptions(theme), [theme]);

  return (
    <NavigationThemeProvider value={navTheme}>
      <Stack screenOptions={screenOptions}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="settings/appearance" options={{ title: t('settings.appearance.title') }} />
      </Stack>
    </NavigationThemeProvider>
  );
}
