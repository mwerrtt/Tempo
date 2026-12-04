import * as SystemUI from 'expo-system-ui';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { applyNativeAppearance, writeAppearancePreference } from '../appearance/storage';
import { resolveScheme, themes, type AppearancePreference, type Theme } from './theme';

interface ThemeContextValue {
  theme: Theme;
  preference: AppearancePreference;
  setPreference: (preference: AppearancePreference) => void;
  /** Son seçim cihaza yazılamadıysa `true`; seçim yine de bu oturumda geçerlidir. */
  saveFailed: boolean;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

interface Props {
  /** Kök düzende eşzamanlı okunan kayıtlı tercih; ilk kare bununla çizilir. */
  initialPreference: AppearancePreference;
  children: ReactNode;
}

export function ThemeProvider({ initialPreference, children }: Props) {
  const [preference, setPreferenceState] = useState(initialPreference);
  const [saveFailed, setSaveFailed] = useState(false);
  // Geçersiz kılma yoksa cihazın şeması; açık/koyu seçiliyken resolveScheme onu yok sayar.
  const system = useColorScheme();
  const theme = themes[resolveScheme(preference, system)];

  useEffect(() => {
    // Gezinme geçişlerinde ve klavye arkasında görünen kök zemin.
    SystemUI.setBackgroundColorAsync(theme.color.bg.canvas).catch(() => {});
  }, [theme]);

  const setPreference = useCallback((next: AppearancePreference) => {
    // Önce görünüm değişir; kalıcı yazma başarısız olsa da kullanıcı seçimini görür.
    applyNativeAppearance(next);
    setPreferenceState(next);
    setSaveFailed(!writeAppearancePreference(next));
  }, []);

  const value = useMemo(
    () => ({ theme, preference, setPreference, saveFailed }),
    [theme, preference, setPreference, saveFailed],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

function useThemeContext(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('ThemeProvider eksik');
  return value;
}

/** Ekranlar renk, yazı ve ölçüye yalnızca buradan erişir (ham hex yok). */
export const useTheme = (): Theme => useThemeContext().theme;

export function useAppearancePreference(): [AppearancePreference, (preference: AppearancePreference) => void] {
  const { preference, setPreference } = useThemeContext();
  return [preference, setPreference];
}

/** Son görünüm seçimi cihaza kaydedilemediyse `true`. */
export const useAppearanceSaveFailed = (): boolean => useThemeContext().saveFailed;
