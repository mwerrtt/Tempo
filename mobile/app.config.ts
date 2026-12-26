import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { ConfigContext, ExpoConfig } from 'expo/config';

import { releaseProblems } from './release/requirements';

/**
 * Uygulama yapılandırması. Açılış ekranı ve kök zemin renkleri token dosyasından
 * okunur (ADR-055): burada ham renk yazılmaz.
 */
type Tokens = { color: Record<'light' | 'dark', Record<'bg' | 'pace', Record<string, { $value: string }>>> };
const tokens = JSON.parse(readFileSync(join(__dirname, '..', 'design', 'tokens', 'ritim.tokens.json'), 'utf8')) as Tokens;
const bg = (scheme: 'light' | 'dark', role: string) => tokens.color[scheme].bg[role]!.$value;

/** Mağaza derlemesi (`TEMPO_RELEASE=1`): eksik ayar varsa derleme başlamaz. */
const isRelease = process.env.TEMPO_RELEASE === '1';
if (isRelease) {
  const problems = releaseProblems(process.env);
  if (problems.length) throw new Error(`Mağaza derlemesi durduruldu:\n- ${problems.join('\n- ')}`);
}
const appId = isRelease ? process.env.TEMPO_APP_ID! : 'dev.local.tempo';

/** Uygulamanın topladığı veriler; hepsi hesaba bağlı, hiçbiri izleme için değil. */
const collected = (type: string) => ({
  NSPrivacyCollectedDataType: `NSPrivacyCollectedDataType${type}`,
  NSPrivacyCollectedDataTypeLinked: true,
  NSPrivacyCollectedDataTypeTracking: false,
  NSPrivacyCollectedDataTypePurposes: ['NSPrivacyCollectedDataTypePurposeAppFunctionality'],
});
const accessed = (api: string, reasons: string[]) => ({ NSPrivacyAccessedAPIType: `NSPrivacyAccessedAPICategory${api}`, NSPrivacyAccessedAPITypeReasons: reasons });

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
    // Yerel kimlik geliştirme içindir; mağaza kimliği TEMPO_APP_ID ile gelir.
    bundleIdentifier: appId,
    // Yalnızca işletim sisteminin HTTPS'i ve Keychain'i kullanılır.
    config: { usesNonExemptEncryption: false },
    // Expo ve React Native paketlerinin beyan ettiği gerekçelerin birleşimi (statik pod'lar için gerekli).
    privacyManifests: {
      NSPrivacyTracking: false,
      NSPrivacyTrackingDomains: [],
      NSPrivacyCollectedDataTypes: ['EmailAddress', 'Name', 'UserID', 'OtherFinancialInfo', 'OtherUserContent'].map(collected),
      NSPrivacyAccessedAPITypes: [
        accessed('UserDefaults', ['CA92.1']),
        accessed('FileTimestamp', ['C617.1', '0A2A.1', '3B52.1']),
        accessed('DiskSpace', ['E174.1', '85F4.1']),
        accessed('SystemBootTime', ['35F9.1']),
      ],
    },
    supportsTablet: false,
    infoPlist: {
      // Yerel Supabase (http://127.0.0.1:54321) yalnızca geliştirmede; mağaza sürümünde yerel ağ da kapalı.
      NSAppTransportSecurity: { NSAllowsArbitraryLoads: false, NSAllowsLocalNetworking: !isRelease },
      // Sistem yüzeyleri (klavyedeki "Bitti", bağlam menüsü, paylaşım sayfası) cihaz dilini izler;
      // yalnızca İngilizce yerelleştirme varken Türkçe cihazda bile İngilizce görünüyordu (ADR-048).
      CFBundleAllowMixedLocalizations: true,
    },
  },
  android: {
    package: appId,
    // Finans kayıtları ve oturum, cihaz yedeğine kopyalanmaz.
    allowBackup: false,
    blockedPermissions: ['android.permission.SYSTEM_ALERT_WINDOW', 'android.permission.READ_EXTERNAL_STORAGE', 'android.permission.WRITE_EXTERNAL_STORAGE'],
    adaptiveIcon: {
      backgroundColor: tokens.color.light.pace.calm!.$value,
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
    ['expo-local-authentication', { faceIDPermission: 'Tempo, uygulama kilidini açmak için Face ID kullanır.' }],
    // Yalnızca cihazda hazırlanan bildirimler; push yetkisi istenmez.
    ['expo-notifications', { enableRemoteNotifications: false }],
  ],
  // Uygulama Türkçe yerelleştirme bildirir (tr.lproj); kullanıcı metinleri yine src/i18n'den gelir.
  locales: { tr: './locales/tr.json' },
  experiments: { typedRoutes: true },
});
