import { useIsFocused, useNavigation } from 'expo-router';
import { useEffect } from 'react';

import { useTheme } from './ThemeProvider';

/**
 * Tempo alanı iki temada da açık renklidir; ekran öndeyken durum çubuğu yazısı koyu
 * olmalı. Stil yığın ekranına verilir (navigation.ts): sekmeler tek yığın ekranıdır,
 * bu yüzden sekmeden çıkınca temanın stiline dönülür. Bu ekran arkada kalsa da takılı
 * durduğu için tema başka bir sekmedeyken değişirse stil yine güncellenir.
 */
export function useFieldStatusBar(active: boolean) {
  const navigation = useNavigation();
  const focused = useIsFocused();
  const { scheme } = useTheme();
  const onField = active && focused;
  useEffect(() => {
    navigation.getParent()?.setOptions({ statusBarStyle: onField || scheme === 'light' ? 'dark' : 'light' });
  }, [navigation, onField, scheme]);
}
