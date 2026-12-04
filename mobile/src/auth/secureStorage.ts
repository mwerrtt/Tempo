import * as SecureStore from 'expo-secure-store';

/**
 * Supabase oturumu için parçalı güvenli depo (ADR-037, ADR-039).
 *
 * Oturum JSON'u (erişim + yenileme belirteci) iOS Keychain / Android Keystore'da
 * tutulur; AsyncStorage gibi şifresiz bir depoya yazılmaz. expo-secure-store
 * 2048 baytı aşan değerlerde uyarır ve bazı Android sürümlerinde yazamaz; bu
 * yüzden değer en çok CHUNK_BYTES UTF-8 baytlık parçalara bölünür (karakter
 * sayısı değil: Türkçe harf 2, emoji 4 bayttır; bir kod noktası asla bölünmez).
 *
 * Yarıda kalan yazma ve silmeye dayanıklılık:
 * - Parçalar iki kuşaktan birine (`a`/`b`) yazılır. İşaretçi anahtarı (`.n`,
 *   değer `a:3`) yeni kuşağın tüm parçaları yazıldıktan sonra tek yazmayla
 *   değiştirilir. İşaretçi değişmeden önce kesilen bir yazma eski değeri
 *   bozmaz; iki değerin parçaları hiçbir zaman karışmaz.
 * - Silme önce işaretçiyi kaldırır (değer hemen okunamaz olur), sonra parçaları
 *   sondan başa siler. Kesilirse kalan parçalar her zaman 0'dan başlayan bir
 *   önektir; sonraki yazma ya da silme bunları yoklayarak temizler.
 * - Eski biçim (`.n` = düz sayı, parçalar `.0`, `.1`…) okunur ve ilk yazmada
 *   yeni biçime taşınır.
 * Belirteçler yalnızca bu cihazda kalır (yedekten başka cihaza taşınmaz).
 */
export const CHUNK_BYTES = 1800;

const OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

type Generation = 'a' | 'b' | '';
const GENERATIONS: readonly Generation[] = ['a', 'b', ''];

/** SecureStore anahtarları yalnızca harf, rakam, ".", "-" ve "_" içerebilir. */
export function storageKey(key: string): string {
  return key.replace(/[^A-Za-z0-9._-]/g, '_');
}

const pointerKey = (key: string) => `${storageKey(key)}.n`;
const chunkKey = (key: string, gen: Generation, index: number) => `${storageKey(key)}.${gen}${index}`;

function utf8Length(codePoint: number): number {
  if (codePoint < 0x80) return 1;
  if (codePoint < 0x800) return 2;
  if (codePoint < 0x10000) return 3;
  return 4;
}

/** Değeri her biri en çok `maxBytes` UTF-8 bayt olan parçalara böler; vekil çiftleri ayrılmaz. */
export function splitUtf8(value: string, maxBytes = CHUNK_BYTES): string[] {
  const parts: string[] = [];
  let current = '';
  let bytes = 0;
  for (const char of value) {
    const size = utf8Length(char.codePointAt(0) ?? 0);
    if (bytes + size > maxBytes && current) {
      parts.push(current);
      current = '';
      bytes = 0;
    }
    current += char;
    bytes += size;
  }
  if (current) parts.push(current);
  return parts;
}

interface Pointer {
  gen: Generation;
  count: number;
}

async function readPointer(key: string): Promise<Pointer | null> {
  const raw = await SecureStore.getItemAsync(pointerKey(key), OPTIONS);
  if (raw === null) return null;
  const match = /^(?:([ab]):)?(\d{1,4})$/.exec(raw);
  if (!match) return null;
  return { gen: (match[1] ?? '') as Generation, count: Number(match[2]) };
}

/** `from` konumundan başlayan ardışık parçaları bulur ve sondan başa siler. */
async function sweep(key: string, gen: Generation, from: number): Promise<void> {
  let end = from;
  while ((await SecureStore.getItemAsync(chunkKey(key, gen, end), OPTIONS)) !== null) end++;
  for (let i = end - 1; i >= from; i--) await SecureStore.deleteItemAsync(chunkKey(key, gen, i), OPTIONS);
}

export const secureSessionStorage = {
  async getItem(key: string): Promise<string | null> {
    const pointer = await readPointer(key);
    if (!pointer) return null;
    const parts: string[] = [];
    for (let i = 0; i < pointer.count; i++) {
      const part = await SecureStore.getItemAsync(chunkKey(key, pointer.gen, i), OPTIONS);
      // Eksik parça: bozuk oturum yerine "oturum yok" döner.
      if (part === null) return null;
      parts.push(part);
    }
    return parts.join('');
  },

  async setItem(key: string, value: string): Promise<void> {
    const previous = await readPointer(key);
    const gen: Generation = previous?.gen === 'a' ? 'b' : 'a';
    const parts = splitUtf8(value);
    for (const [i, part] of parts.entries()) await SecureStore.setItemAsync(chunkKey(key, gen, i), part, OPTIONS);
    // Önceki kesintilerden bu kuşakta kalmış fazla parçalar.
    await sweep(key, gen, parts.length);
    await SecureStore.setItemAsync(pointerKey(key), `${gen}:${parts.length}`, OPTIONS);
    // İşaretçi değişti: eski kuşak artık okunmaz, temizlenir.
    for (const other of GENERATIONS) if (other !== gen) await sweep(key, other, 0);
  },

  async removeItem(key: string): Promise<void> {
    await SecureStore.deleteItemAsync(pointerKey(key), OPTIONS);
    for (const gen of GENERATIONS) await sweep(key, gen, 0);
  },
};
