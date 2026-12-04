import Storage from 'expo-sqlite/kv-store';
import { Appearance } from 'react-native';

import { DEFAULT_APPEARANCE, isAppearancePreference, type AppearancePreference } from '../theme/theme';

/** Önizlemedeki localStorage anahtarıyla aynı ad (ADR-026). */
export const APPEARANCE_KEY = 'tempo.appearance';

/**
 * Tercihi eşzamanlı okur: kök bileşen ilk kez çizilmeden önce çağrılır, böylece
 * ilk kare doğru temayla çizilir. Okunamazsa ya da değer tanınmıyorsa `system`.
 */
export function readAppearancePreference(): AppearancePreference {
  try {
    const stored = Storage.getItemSync(APPEARANCE_KEY);
    return isAppearancePreference(stored) ? stored : DEFAULT_APPEARANCE;
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

/**
 * Tercihi kalıcı yazar. Depolama hatası (dolu disk, bozuk veritabanı) uygulamayı
 * çökertmez: `false` döner, çağıran tercihi bellekte uygular ve kullanıcıya
 * kaydedilemediğini söyler (Faz 2 inceleme bulgusu).
 */
export function writeAppearancePreference(preference: AppearancePreference): boolean {
  try {
    Storage.setItemSync(APPEARANCE_KEY, preference);
    return true;
  } catch {
    return false;
  }
}

/**
 * Yerel yüzeyleri (uyarılar, klavye, seçiciler, durum çubuğu) aynı temaya
 * bağlar. `system` için geçersiz kılma kaldırılır ve cihaz ayarı izlenir.
 */
export function applyNativeAppearance(preference: AppearancePreference): void {
  Appearance.setColorScheme(preference === 'system' ? 'unspecified' : preference);
}
