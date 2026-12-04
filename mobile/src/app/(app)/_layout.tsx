import { Stack } from 'expo-router';
import { useMemo } from 'react';

import { t } from '../../i18n';
import { stackScreenOptions } from '../../theme/navigation';
import { useTheme } from '../../theme/ThemeProvider';

/** Oturum açık ve onboarding tamam: sekmeler ve üstlerinde açılan ayar ekranları. */
export default function AppLayout() {
  const theme = useTheme();
  const options = useMemo(() => stackScreenOptions(theme), [theme]);
  return (
    <Stack screenOptions={options}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="settings/index" options={{ title: t('settings.title') }} />
      <Stack.Screen name="settings/appearance" options={{ title: t('settings.appearance.title') }} />
      <Stack.Screen name="settings/preferences" options={{ title: t('settings.preferences') }} />
      <Stack.Screen name="settings/cycle" options={{ title: t('settings.cycle') }} />
    </Stack>
  );
}
