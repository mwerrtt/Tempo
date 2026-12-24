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
    infoPlist: {
      // Yerel Supabase (http://127.0.0.1:54321) yalnızca geliştirmede; uzak sunucu HTTPS olmak zorunda.
      NSAppTransportSecurity: { NSAllowsArbitraryLoads: false, NSAllowsLocalNetworking: true },
      // Sistem yüzeyleri (klavyedeki "Bitti", bağlam menüsü, paylaşım sayfası) cihaz dilini izler;
      // yalnızca İngilizce yerelleştirme varken Türkçe cihazda bile İngilizce görünüyordu (ADR-048).
      CFBundleAllowMixedLocalizations: true,
    },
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
    // Oturum belirteçleri Keychain/Keystore'da tutulur (ADR-037).
    'expo-secure-store',
    // Bölge, saat dilimi ve para birimi önerisi cihaz ayarından okunur.
    'expo-localization',
  ],
  // Uygulama Türkçe yerelleştirme bildirir (tr.lproj); kullanıcı metinleri yine src/i18n'den gelir.
  locales: { tr: './locales/tr.json' },
  experiments: { typedRoutes: true },
});
