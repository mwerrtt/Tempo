import * as SecureStore from 'expo-secure-store';

/**
 * Supabase oturumu için parçalı güvenli depo (ADR-037).
 *
 * Oturum JSON'u (erişim + yenileme belirteci) iOS Keychain / Android Keystore'da
 * tutulur; AsyncStorage gibi şifresiz bir depoya yazılmaz. expo-secure-store
 * 2048 baytı aşan değerlerde uyarır ve bazı Android sürümlerinde yazamaz; bu
 * yüzden değer CHUNK karakterlik parçalara bölünür ve parça sayısı ayrı bir
 * anahtarda saklanır. Belirteçler yalnızca bu cihazda kalır (yedekten başka
 * cihaza taşınmaz).
 */
export const CHUNK_SIZE = 1800;

const OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

/** SecureStore anahtarları yalnızca harf, rakam, ".", "-" ve "_" içerebilir. */
export function storageKey(key: string): string {
  return key.replace(/[^A-Za-z0-9._-]/g, '_');
}

const countKey = (key: string) => `${storageKey(key)}.n`;
const chunkKey = (key: string, index: number) => `${storageKey(key)}.${index}`;

async function readCount(key: string): Promise<number | null> {
  const raw = await SecureStore.getItemAsync(countKey(key), OPTIONS);
  if (raw === null) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 ? n : null;
}

async function removeChunks(key: string, from: number, to: number): Promise<void> {
  for (let i = from; i < to; i++) await SecureStore.deleteItemAsync(chunkKey(key, i), OPTIONS);
}

export const secureSessionStorage = {
  async getItem(key: string): Promise<string | null> {
    const count = await readCount(key);
    if (count === null) return null;
    const parts: string[] = [];
    for (let i = 0; i < count; i++) {
      const part = await SecureStore.getItemAsync(chunkKey(key, i), OPTIONS);
      // Yarım kalmış bir yazma: bozuk oturum yerine "oturum yok" döner.
      if (part === null) return null;
      parts.push(part);
    }
    return parts.join('');
  },

  async setItem(key: string, value: string): Promise<void> {
    const previous = (await readCount(key)) ?? 0;
    const parts: string[] = [];
    for (let i = 0; i < value.length; i += CHUNK_SIZE) parts.push(value.slice(i, i + CHUNK_SIZE));
    for (const [i, part] of parts.entries()) await SecureStore.setItemAsync(chunkKey(key, i), part, OPTIONS);
    await SecureStore.setItemAsync(countKey(key), String(parts.length), OPTIONS);
    if (previous > parts.length) await removeChunks(key, parts.length, previous);
  },

  async removeItem(key: string): Promise<void> {
    const count = (await readCount(key)) ?? 0;
    await removeChunks(key, 0, count);
    await SecureStore.deleteItemAsync(countKey(key), OPTIONS);
  },
};
