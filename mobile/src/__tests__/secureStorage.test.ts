import * as SecureStore from 'expo-secure-store';

import { CHUNK_SIZE, secureSessionStorage, storageKey } from '../auth/secureStorage';

const mockStore = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 'afterFirstUnlockThisDeviceOnly',
  getItemAsync: jest.fn(async (k: string) => mockStore.get(k) ?? null),
  setItemAsync: jest.fn(async (k: string, v: string) => void mockStore.set(k, v)),
  deleteItemAsync: jest.fn(async (k: string) => void mockStore.delete(k)),
}));

const KEY = 'sb-127-auth-token';

beforeEach(() => {
  mockStore.clear();
  jest.clearAllMocks();
});

describe('parçalı güvenli oturum deposu', () => {
  it('2048 baytı aşan oturumu parçalara bölüp aynen geri okur; her parça sınırın altında', async () => {
    const session = JSON.stringify({ access_token: 'a'.repeat(3000), refresh_token: 'r'.repeat(40), user: { id: 'me' } });
    await secureSessionStorage.setItem(KEY, session);
    expect(await secureSessionStorage.getItem(KEY)).toBe(session);
    const parts = [...mockStore.entries()].filter(([k]) => /\.\d+$/.test(k));
    expect(parts.length).toBe(Math.ceil(session.length / CHUNK_SIZE));
    for (const [, v] of parts) expect(new TextEncoder().encode(v).length).toBeLessThan(2048);
  });

  it('yalnızca bu cihaza özel Keychain erişilebilirliğiyle yazar', async () => {
    await secureSessionStorage.setItem(KEY, 'x');
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(expect.any(String), expect.any(String), {
      keychainAccessible: 'afterFirstUnlockThisDeviceOnly',
    });
  });

  it('kısalan değer eski parçaları siler; silme her şeyi kaldırır', async () => {
    await secureSessionStorage.setItem(KEY, 'b'.repeat(CHUNK_SIZE * 3));
    await secureSessionStorage.setItem(KEY, 'kısa');
    expect(await secureSessionStorage.getItem(KEY)).toBe('kısa');
    expect([...mockStore.keys()].sort()).toEqual([`${KEY}.0`, `${KEY}.n`]);
    await secureSessionStorage.removeItem(KEY);
    expect(mockStore.size).toBe(0);
    expect(await secureSessionStorage.getItem(KEY)).toBeNull();
  });

  it('eksik parça bozuk oturum yerine "oturum yok" döndürür', async () => {
    await secureSessionStorage.setItem(KEY, 'c'.repeat(CHUNK_SIZE * 2));
    mockStore.delete(`${KEY}.1`);
    expect(await secureSessionStorage.getItem(KEY)).toBeNull();
  });

  it('anahtar SecureStore karakter kümesine indirgenir', () => {
    expect(storageKey('sb-127-auth-token')).toBe('sb-127-auth-token');
    expect(storageKey('sb:x/y z')).toBe('sb_x_y_z');
  });
});
