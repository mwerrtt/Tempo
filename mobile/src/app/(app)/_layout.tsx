import { Stack } from 'expo-router';
import { useMemo } from 'react';

import { useAuth } from '../../auth/AuthProvider';
import { FinanceProvider } from '../../data/store';
import { t } from '../../i18n';
import { ReminderSync } from '../../reminders/ReminderSync';
import { LockGate } from '../../security/LockGate';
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
      <ReminderSync />
      <LockGate userId={userId}>
        <Stack screenOptions={options}>
          {/* Başlık görünmez; geri düğmesinin VoiceOver etiketi olur (yoksa "(tabs)" okunur). */}
          <Stack.Screen name="(tabs)" options={{ headerShown: false, title: t('common.back') }} />
          <Stack.Screen name="settings/index" options={{ title: t('settings.title') }} />
          <Stack.Screen name="settings/appearance" options={{ title: t('settings.appearance.title') }} />
          <Stack.Screen name="settings/preferences" options={{ title: t('settings.preferences') }} />
          <Stack.Screen name="settings/cycle" options={{ title: t('settings.cycle') }} />
          <Stack.Screen name="settings/reminders" options={{ title: t('reminder.setting') }} />
          <Stack.Screen name="settings/security" options={{ title: t('lock.setting') }} />
          <Stack.Screen name="settings/data" options={{ title: t('data.title') }} />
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
          <Stack.Screen name="goals/edit" options={{ title: t('goals.add') }} />
          <Stack.Screen name="goals/[id]" options={{ title: t('tabs.goals') }} />
          <Stack.Screen name="budgets/index" options={{ title: t('budgets.title') }} />
          <Stack.Screen name="budgets/edit" options={{ title: t('budgets.title') }} />
          <Stack.Screen name="debts/index" options={{ title: t('debts.title') }} />
          <Stack.Screen name="debts/new" options={{ title: t('debt.new') }} />
          <Stack.Screen name="debts/[id]" options={{ title: t('debts.title') }} />
          <Stack.Screen name="groups/new" options={{ title: t('groups.new') }} />
          <Stack.Screen name="groups/join" options={{ title: t('join.title') }} />
          <Stack.Screen name="groups/[id]/index" options={{ title: t('tabs.groups') }} />
          <Stack.Screen name="groups/[id]/expense" options={{ title: t('group.addExpense') }} />
          <Stack.Screen name="groups/[id]/view" options={{ title: t('group.expenses') }} />
          <Stack.Screen name="groups/[id]/settle" options={{ title: t('settle.title') }} />
          <Stack.Screen name="groups/[id]/members" options={{ title: t('group.members') }} />
          <Stack.Screen name="groups/[id]/activity" options={{ title: t('group.activity') }} />
          <Stack.Screen name="calendar" options={{ title: t('calendar.title') }} />
        </Stack>
      </LockGate>
    </FinanceProvider>
  );
}
