import Storage from 'expo-sqlite/kv-store';
import { useSyncExternalStore } from 'react';

/**
 * Cihazda kalan küçük tercihler (uygulama kilidi, hatırlatıcılar). Sunucuya
 * gitmez; finansal veri içermez. Okuma eşzamanlıdır, yazma başarısızsa `false`.
 */
export function devicePref<T>(key: string, fallback: T, parse: (raw: unknown) => T) {
  const listeners = new Set<() => void>();
  let value: T | undefined;
  const get = (): T => {
    if (value === undefined) {
      try {
        const raw = Storage.getItemSync(key);
        value = raw === null || raw === undefined ? fallback : parse(JSON.parse(raw));
      } catch {
        value = fallback;
      }
    }
    return value;
  };
  const set = (next: T): boolean => {
    let saved = true;
    try {
      Storage.setItemSync(key, JSON.stringify(next));
    } catch {
      saved = false;
    }
    value = next;
    listeners.forEach((l) => l());
    return saved;
  };
  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => void listeners.delete(l);
  };
  return { get, set, use: () => useSyncExternalStore(subscribe, get) };
}
