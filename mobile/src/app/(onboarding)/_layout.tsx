import { Stack } from 'expo-router';
import { useMemo } from 'react';

import { stackScreenOptions } from '../../theme/navigation';
import { useTheme } from '../../theme/ThemeProvider';

/** İlk kurulum: tek ekran, iki adım (dil ve bölge → maaş günü). */
export default function OnboardingLayout() {
  const theme = useTheme();
  const options = useMemo(() => ({ ...stackScreenOptions(theme), headerShown: false }), [theme]);
  return <Stack screenOptions={options} />;
}
