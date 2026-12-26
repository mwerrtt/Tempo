import { Barlow_400Regular, Barlow_500Medium, Barlow_600SemiBold } from '@expo-google-fonts/barlow';
import { BarlowCondensed_600SemiBold, BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed';
import { useFonts, type FontSource } from 'expo-font';
import { Stack, ThemeProvider as NavigationThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useMemo, useState } from 'react';

import { applyNativeAppearance, readAppearancePreference } from '../appearance/storage';
import { AuthProvider, useAuth } from '../auth/AuthProvider';
import { Button } from '../components/ui/Button';
import { ErrorView } from '../components/ui/States';
import { supabaseConfig } from '../config';
import { t } from '../i18n';
import { supabase } from '../lib/supabase';
import { isBootstrapping, routeGroup } from '../navigation/routeGroup';
import { navigationTheme, stackScreenOptions } from '../theme/navigation';
import { ThemeProvider, useTheme } from '../theme/ThemeProvider';
import type { fontFaces } from '../theme/tokens.generated';

// Açılış ekranı yazı yüzleri ve ilk oturum denetimi bitene kadar kalır.
SplashScreen.preventAutoHideAsync().catch(() => {});

// Tercih, bileşen ağacı çizilmeden önce eşzamanlı okunur (ADR-026: yanıp sönme yok).
const initialPreference = readAppearancePreference();
applyNativeAppearance(initialPreference);

/** Token'ların kullandığı her yazı yüzü burada olmalı; eksik ya da fazla anahtar derlemeyi kırar. */
const FONT_SOURCES: Record<(typeof fontFaces)[number], FontSource> = {
  BarlowCondensed_600SemiBold,
  BarlowCondensed_700Bold,
  Barlow_400Regular,
  Barlow_500Medium,
  Barlow_600SemiBold,
};

const hideSplash = () => SplashScreen.hideAsync().catch(() => {});

export default function RootLayout() {
  const [loaded, error] = useFonts(FONT_SOURCES);
  // Yazı yüzü yüklenemezse sistem yazısıyla devam edilir; uygulama kilitlenmez.
  if (!loaded && !error) return null;
  return (
    <ThemeProvider initialPreference={initialPreference}>
      {supabase ? (
        <AuthProvider client={supabase}>
          <Navigation />
        </AuthProvider>
      ) : (
        <ConfigError />
      )}
    </ThemeProvider>
  );
}

/**
 * Korumalı rota grupları (ADR-037). Korumalar yalnızca `routeGroup` sonucuna
 * bakar; koruması kalkan grubun ekranları yığından çıkar ve kullanıcı açık
 * olan grubun ilk ekranına yönlendirilir.
 */
function Navigation() {
  const theme = useTheme();
  const auth = useAuth();
  const navTheme = useMemo(() => navigationTheme(theme), [theme]);
  const screenOptions = useMemo(() => ({ ...stackScreenOptions(theme), headerShown: false }), [theme]);
  const group = routeGroup({
    status: auth.status,
    profileState: auth.profileState,
    onboarded: Boolean(auth.account?.profile.onboardedAt),
    recoveryPending: auth.recoveryPending,
  });
  // Açılışta bir kez: oturum ve profil hazır olana dek yerel açılış ekranı görünür kalır.
  // Sonraki girişlerde profil yüklenirken giriş ekranı (düğme yükleniyor) görünür kalır.
  const [booted, setBooted] = useState(false);
  if (!booted && !isBootstrapping(auth)) setBooted(true);
  useEffect(() => {
    if (booted) hideSplash();
  }, [booted]);

  if (!booted || group === 'splash') return null;
  if (group === 'profileError') return <ProfileError />;

  return (
    <NavigationThemeProvider value={navTheme}>
      <Stack screenOptions={screenOptions}>
        <Stack.Protected guard={group === 'app'}>
          <Stack.Screen name="(app)" options={{ title: t('common.back') }} />
        </Stack.Protected>
        <Stack.Protected guard={group === 'onboarding'}>
          <Stack.Screen name="(onboarding)" options={{ title: t('common.back') }} />
        </Stack.Protected>
        <Stack.Protected guard={group === 'auth'}>
          <Stack.Screen name="(auth)" options={{ title: t('common.back') }} />
        </Stack.Protected>
        <Stack.Screen name="legal/[doc]" options={{ headerShown: true, title: '' }} />
      </Stack>
    </NavigationThemeProvider>
  );
}

function ProfileError() {
  const { reloadAccount, signOut } = useAuth();
  const [busy, setBusy] = useState<'retry' | 'signOut' | null>(null);
  const act = (kind: 'retry' | 'signOut', fn: () => Promise<void>) => async () => {
    setBusy(kind);
    try {
      await fn();
    } catch {
      // Çıkış da başarısızsa ekran kalır; kullanıcı yeniden deneyebilir.
    } finally {
      setBusy(null);
    }
  };
  return (
    <ErrorView title={t('profileError.title')} body={t('profileError.body')} testID="profile-error">
      <Button label={t('common.retry')} onPress={act('retry', reloadAccount)} loading={busy === 'retry'} testID="profile-retry" />
      <Button
        label={t('settings.signOut')}
        variant="secondary"
        onPress={act('signOut', signOut)}
        loading={busy === 'signOut'}
        testID="profile-sign-out"
      />
    </ErrorView>
  );
}

function ConfigError() {
  useEffect(() => {
    hideSplash();
  }, []);
  const secret = !supabaseConfig.ok && supabaseConfig.reason === 'secret';
  return (
    <ErrorView
      title={t(secret ? 'config.secret.title' : 'config.missing.title')}
      body={t(secret ? 'config.secret.body' : 'config.missing.body')}
      testID="config-error"
    />
  );
}
