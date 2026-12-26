import { Stack } from 'expo-router';
import { useMemo } from 'react';

import { useAuth } from '../../auth/AuthProvider';
import { stackScreenOptions } from '../../theme/navigation';
import { useTheme } from '../../theme/ThemeProvider';

export const unstable_settings = { anchor: 'welcome' };

/**
 * Oturum açılmamışken görünen yığın: karşılama, giriş, kayıt, parola sıfırlama.
 * Kurtarma kodu doğrulanmış (oturum açık) ama parola kaydedilmemişse yalnızca
 * parola sıfırlama ekranı açık kalır; uygulama yeniden açılsa bile (ADR-039).
 */
export default function AuthLayout() {
  const theme = useTheme();
  const { recoveryPending, status } = useAuth();
  const recovering = recoveryPending && status === 'signedIn';
  const options = useMemo(() => ({ ...stackScreenOptions(theme), title: '' }), [theme]);
  return (
    <Stack screenOptions={options}>
      <Stack.Protected guard={!recovering}>
        {/* Karşılama alanı iki temada da açık renkli: durum çubuğu yazısı koyu. */}
        <Stack.Screen name="welcome" options={{ headerShown: false, statusBarStyle: 'dark' }} />
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="sign-up" />
      </Stack.Protected>
      <Stack.Screen name="forgot-password" />
    </Stack>
  );
}
