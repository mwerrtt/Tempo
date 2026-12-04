import { DefaultTheme } from 'expo-router';

import type { Theme } from './theme';

/** Gezinme kütüphanesinin renkleri token'lardan gelir. */
export function navigationTheme(theme: Theme): typeof DefaultTheme {
  const { color } = theme;
  return {
    ...DefaultTheme,
    dark: theme.scheme === 'dark',
    colors: {
      ...DefaultTheme.colors,
      primary: color.text.link,
      background: color.bg.canvas,
      card: color.bg.canvas,
      text: color.text.primary,
      border: color.border.divider,
      notification: color.bg.accent,
    },
  };
}

/**
 * Yığın ekran seçenekleri.
 *
 * Durum çubuğu stili her ekran için burada verilir. iOS'ta
 * UIViewControllerBasedStatusBarAppearance açık olduğundan stili react-native-screens
 * ekran başına belirler. Genel `StatusBar` bileşeni ise geri dönüşte geçersiz kalıyordu.
 * Simülatörde görülen durum: cihaz koyu, tercih açıkken ana ekranda durum çubuğu yazısı beyazdı.
 */
export function stackScreenOptions(theme: Theme) {
  const { color, typography } = theme;
  return {
    statusBarStyle: theme.scheme === 'dark' ? 'light' : 'dark',
    headerShadowVisible: false,
    headerStyle: { backgroundColor: color.bg.canvas },
    headerTintColor: color.text.primary,
    headerTitleStyle: { fontFamily: typography.heading.fontFamily, fontSize: typography.heading.fontSize },
    headerBackButtonDisplayMode: 'minimal',
    contentStyle: { backgroundColor: color.bg.canvas },
  } as const;
}
