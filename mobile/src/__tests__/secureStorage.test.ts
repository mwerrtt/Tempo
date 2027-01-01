import * as SecureStore from 'expo-secure-store';

import { CHUNK_BYTES, secureSessionStorage, splitUtf8, storageKey } from '../auth/secureStorage';

const mockStore = new Map<string, string>();
/** Kesinti benzetimi: sayaç sıfıra inince bir sonraki yazma/silme hata fırlatır. */
const mockFail = { writesLeft: Infinity, deletesLeft: Infinity };
jest.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 'afterFirstUnlockThisDeviceOnly',
  getItemAsync: jest.fn(async (k: string) => mockStore.get(k) ?? null),
  setItemAsync: jest.fn(async (k: string, v: string) => {
    if (mockFail.writesLeft-- <= 0) throw new Error('uygulama kapandı');
    mockStore.set(k, v);
  }),
  deleteItemAsync: jest.fn(async (k: string) => {
    if (mockFail.deletesLeft-- <= 0) throw new Error('uygulama kapandı');
    mockStore.delete(k);
  }),
}));

const KEY = 'sb-127-auth-token';
const bytes = (s: string) => new TextEncoder().encode(s).length;
const keys = () => [...mockStore.keys()].sort();

beforeEach(() => {
  mockStore.clear();
  mockFail.writesLeft = Infinity;
  mockFail.deletesLeft = Infinity;
  jest.clearAllMocks();
});

describe('parçalı güvenli oturum deposu', () => {
  it('2048 baytı aşan oturumu parçalara bölüp aynen geri okur; her parça sınırın altında', async () => {
    const session = JSON.stringify({ access_token: 'a'.repeat(3000), refresh_token: 'r'.repeat(40), user: { id: 'me' } });
    await secureSessionStorage.setItem(KEY, session);
    expect(await secureSessionStorage.getItem(KEY)).toBe(session);
    const parts = [...mockStore.entries()].filter(([k]) => k !== `${KEY}.n`);
    expect(parts.length).toBe(Math.ceil(bytes(session) / CHUNK_BYTES));
    for (const [, v] of parts) expect(bytes(v)).toBeLessThanOrEqual(CHUNK_BYTES);
  });

  it('parçalar karakter değil UTF-8 bayt sınırıyla bölünür; çok baytlı karakterler ve emoji bölünmez', async () => {
    const value = JSON.stringify({ name: 'ğüşiöç'.repeat(400), note: '₺🙂'.repeat(300) });
    const parts = splitUtf8(value);
    expect(parts.join('')).toBe(value);
    for (const p of parts) {
      expect(bytes(p)).toBeLessThanOrEqual(CHUNK_BYTES);
      // Yarım vekil çifti yok: her parça kendi başına geçerli UTF-16.
      expect(p).toBe(p.normalize());
      expect(/[\uD800-\uDBFF]$/.test(p)).toBe(false);
    }
    await secureSessionStorage.setItem(KEY, value);
    expect(await secureSessionStorage.getItem(KEY)).toBe(value);
  });

  it('yalnızca bu cihaza özel Keychain erişilebilirliğiyle yazar', async () => {
    await secureSessionStorage.setItem(KEY, 'x');
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(expect.any(String), expect.any(String), {
      keychainAccessible: 'afterFirstUnlockThisDeviceOnly',
    });
  });

  it('kısalan değer eski parçaları siler; silme her şeyi kaldırır', async () => {
    await secureSessionStorage.setItem(KEY, 'b'.repeat(CHUNK_BYTES * 3));
    await secureSessionStorage.setItem(KEY, 'kısa');
    expect(await secureSessionStorage.getItem(KEY)).toBe('kısa');
    expect(keys()).toEqual([`${KEY}.b0`, `${KEY}.n`]);
    await secureSessionStorage.removeItem(KEY);
    expect(mockStore.size).toBe(0);
    expect(await secureSessionStorage.getItem(KEY)).toBeNull();
  });

  it('değiştirme yarıda kesilirse eski oturum bozulmadan okunur; sonraki yazma artıkları temizler', async () => {
    const old = 'e'.repeat(CHUNK_BYTES * 2 + 10);
    await secureSessionStorage.setItem(KEY, old);
    mockFail.writesLeft = 2; // yeni kuşağın 3 parçasından ikisi yazılır, işaretçi değişmez
    await expect(secureSessionStorage.setItem(KEY, 'y'.repeat(CHUNK_BYTES * 3))).rejects.toThrow();
    expect(await secureSessionStorage.getItem(KEY)).toBe(old);

    mockFail.writesLeft = Infinity;
    await secureSessionStorage.setItem(KEY, 'yeni');
    expect(await secureSessionStorage.getItem(KEY)).toBe('yeni');
    expect(keys()).toEqual([`${KEY}.b0`, `${KEY}.n`]);
  });

  it('işaretçi değiştikten sonra temizlik kesilirse yeni değer okunur; artıklar sonra temizlenir', async () => {
    await secureSessionStorage.setItem(KEY, 'e'.repeat(CHUNK_BYTES * 3));
    mockFail.deletesLeft = 1; // eski kuşağın üç parçasından yalnızca sonuncusu silinir
    await expect(secureSessionStorage.setItem(KEY, 'yeni')).rejects.toThrow();
    expect(await secureSessionStorage.getItem(KEY)).toBe('yeni');
    expect(keys()).toEqual([`${KEY}.a0`, `${KEY}.a1`, `${KEY}.b0`, `${KEY}.n`]);

    mockFail.deletesLeft = Infinity;
    await secureSessionStorage.setItem(KEY, 'daha yeni');
    expect(await secureSessionStorage.getItem(KEY)).toBe('daha yeni');
    expect(keys()).toEqual([`${KEY}.a0`, `${KEY}.n`]);
  });

  it('silme yarıda kesilirse oturum hemen okunamaz; yeniden silme artıkları kaldırır', async () => {
    await secureSessionStorage.setItem(KEY, 'e'.repeat(CHUNK_BYTES * 3));
    mockFail.deletesLeft = 2; // işaretçi ve son parça silinir, ilk iki parça kalır
    await expect(secureSessionStorage.removeItem(KEY)).rejects.toThrow();
    expect(await secureSessionStorage.getItem(KEY)).toBeNull();
    expect(keys()).toEqual([`${KEY}.a0`, `${KEY}.a1`]);

    mockFail.deletesLeft = Infinity;
    await secureSessionStorage.removeItem(KEY);
    expect(mockStore.size).toBe(0);
  });

  it('eski biçimdeki (düz sayı) oturum okunur ve ilk yazmada yeni biçime taşınır', async () => {
    mockStore.set(`${KEY}.n`, '2');
    mockStore.set(`${KEY}.0`, 'eski-');
    mockStore.set(`${KEY}.1`, 'oturum');
    expect(await secureSessionStorage.getItem(KEY)).toBe('eski-oturum');
    await secureSessionStorage.setItem(KEY, 'yeni');
    expect(keys()).toEqual([`${KEY}.a0`, `${KEY}.n`]);
    expect(await secureSessionStorage.getItem(KEY)).toBe('yeni');
  });

  it('eksik parça ya da bozuk işaretçi bozuk oturum yerine "oturum yok" döndürür', async () => {
    await secureSessionStorage.setItem(KEY, 'c'.repeat(CHUNK_BYTES * 2));
    mockStore.delete(`${KEY}.a1`);
    expect(await secureSessionStorage.getItem(KEY)).toBeNull();
    mockStore.set(`${KEY}.n`, 'z:9');
    expect(await secureSessionStorage.getItem(KEY)).toBeNull();
  });

  it('anahtar SecureStore karakter kümesine indirgenir', () => {
    expect(storageKey('sb-127-auth-token')).toBe('sb-127-auth-token');
    expect(storageKey('sb:x/y z')).toBe('sb_x_y_z');
  });
});
