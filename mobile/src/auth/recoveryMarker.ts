import * as SecureStore from 'expo-secure-store';

/**
 * Kalıcı parola kurtarma işareti (ADR-039).
 *
 * Kurtarma kodu doğrulanınca Supabase tam bir oturum açar ve bu oturum Keychain'e
 * yazılır. Yeni parola kaydedilmeden uygulama kapanırsa, yalnızca bellekte tutulan
 * bir bayrak kaybolur ve kullanıcı yeniden açılışta parolasını belirlemeden
 * uygulamaya geçerdi. Bu işaret oturumla aynı güvenli depoda durur:
 * - kod doğrulamadan ÖNCE yazılır (yazılamazsa doğrulama denenmez),
 * - parola kaydedilince ya da yerel oturum gerçekten silinince kaldırılır,
 * - okunamazsa "kurtarma sürüyor" sayılır (kapalı hata: uygulamaya geçilmez).
 *
 * Bu bir istemci akış korumasıdır, sunucu sınırı değildir: kurtarma oturumu
 * sunucuda normal bir oturumdur (docs/SECURITY.md).
 */
const KEY = 'tempo.recovery-pending';
const OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

export const recoveryMarker = {
  async read(): Promise<boolean> {
    try {
      return (await SecureStore.getItemAsync(KEY, OPTIONS)) !== null;
    } catch {
      return true;
    }
  },
  async set(): Promise<void> {
    await SecureStore.setItemAsync(KEY, '1', OPTIONS);
  },
  async clear(): Promise<void> {
    await SecureStore.deleteItemAsync(KEY, OPTIONS);
  },
};
