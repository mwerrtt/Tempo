import { Stack } from 'expo-router';
import { useMemo } from 'react';

import { stackScreenOptions } from '../../theme/navigation';
import { useTheme } from '../../theme/ThemeProvider';

export const unstable_settings = { initialRouteName: 'welcome' };

/** Oturum açılmamışken görünen yığın: karşılama, giriş, kayıt, parola sıfırlama. */
export default function AuthLayout() {
  const theme = useTheme();
  const options = useMemo(() => ({ ...stackScreenOptions(theme), title: '' }), [theme]);
  return (
    <Stack screenOptions={options}>
      <Stack.Screen name="welcome" options={{ headerShown: false }} />
      <Stack.Screen name="sign-in" />
      <Stack.Screen name="sign-up" />
      <Stack.Screen name="forgot-password" />
    </Stack>
  );
}
