import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Uygulama yapılandırması. Açılış ekranı ve kök zemin renkleri token dosyasından
 * okunur (ADR-025): burada ham renk yazılmaz.
 */
type Tokens = { color: Record<'light' | 'dark', { bg: Record<string, { $value: string }> }> };
const tokens = JSON.parse(readFileSync(join(__dirname, '..', 'design', 'tokens', 'gelgit.tokens.json'), 'utf8')) as Tokens;
const bg = (scheme: 'light' | 'dark', role: string) => tokens.color[scheme].bg[role]!.$value;

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Tempo',
  slug: 'tempo',
  scheme: 'tempo',
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  // Görünüm tercihi uygulamada yönetilir (ADR-026); yerel yüzeyler cihazı izleyebilsin diye otomatik.
  userInterfaceStyle: 'automatic',
  backgroundColor: bg('light', 'canvas'),
  ios: {
    // Yerel geliştirme kimliği; mağaza kimliği Apple hesabı açılınca belirlenir (Faz 7).
    bundleIdentifier: 'dev.local.tempo',
    supportsTablet: false,
  },
  android: {
    package: 'dev.local.tempo',
    adaptiveIcon: {
      backgroundColor: bg('light', 'hero'),
      foregroundImage: './assets/android-icon-foreground.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  plugins: [
    'expo-router',
    'expo-status-bar',
    [
      'expo-splash-screen',
      {
        image: './assets/splash-icon.png',
        imageWidth: 120,
        backgroundColor: bg('light', 'canvas'),
        dark: { image: './assets/splash-icon-dark.png', backgroundColor: bg('dark', 'canvas') },
      },
    ],
    'expo-font',
    'expo-sqlite',
  ],
  experiments: { typedRoutes: true },
});
