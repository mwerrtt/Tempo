import { Stack } from 'expo-router';
import { useMemo } from 'react';

import { useAuth } from '../../auth/AuthProvider';
import { FinanceProvider } from '../../data/store';
import { t } from '../../i18n';
import { stackScreenOptions } from '../../theme/navigation';
import { useTheme } from '../../theme/ThemeProvider';

/**
 * Oturum açık ve onboarding tamam: sekmeler ve üstlerinde açılan ekranlar.
 * Finans önbelleği kullanıcı kimliğiyle anahtarlanır; kullanıcı değişince
 * sağlayıcı yeniden kurulur, eski kullanıcının verisi ve uçuştaki yanıtları atılır.
 */
export default function AppLayout() {
  const theme = useTheme();
  const { client, session } = useAuth();
  const options = useMemo(() => stackScreenOptions(theme), [theme]);
  const userId = session?.user.id;
  // Çıkış anında korumalı grup kapanana dek boş kalır; veri katmanı oturumsuz kurulmaz.
  if (!userId) return null;
  return (
    <FinanceProvider key={userId} client={client} userId={userId}>
      <Stack screenOptions={options}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="settings/index" options={{ title: t('settings.title') }} />
        <Stack.Screen name="settings/appearance" options={{ title: t('settings.appearance.title') }} />
        <Stack.Screen name="settings/preferences" options={{ title: t('settings.preferences') }} />
        <Stack.Screen name="settings/cycle" options={{ title: t('settings.cycle') }} />
        <Stack.Screen name="setup" options={{ title: t('setup.title') }} />
        <Stack.Screen name="wallets/index" options={{ title: t('wallets.title') }} />
        <Stack.Screen name="wallets/new" options={{ title: t('wallets.add') }} />
        <Stack.Screen name="wallets/[id]" options={{ title: t('wallets.title') }} />
        <Stack.Screen name="plans/index" options={{ title: t('plans.title') }} />
        <Stack.Screen name="plans/income" options={{ title: t('plan.form.newIncome') }} />
        <Stack.Screen name="plans/commitment" options={{ title: t('plan.form.newCommitment') }} />
        <Stack.Screen name="add" options={{ title: t('add.title'), presentation: 'modal' }} />
        <Stack.Screen name="history" options={{ title: t('history.title') }} />
        <Stack.Screen name="transaction/[id]" options={{ title: t('tx.title') }} />
        <Stack.Screen name="categories/index" options={{ title: t('categories.title') }} />
        <Stack.Screen name="categories/edit" options={{ title: t('categories.edit') }} />
      </Stack>
    </FinanceProvider>
  );
}
