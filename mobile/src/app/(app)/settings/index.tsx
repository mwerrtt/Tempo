import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Alert, Linking, View } from 'react-native';

import { toActionError, useAccount, useAuth } from '../../../auth/AuthProvider';
import { APPEARANCE_LABEL } from '../../../components/AppearanceOption';
import { ThemedText } from '../../../components/ThemedText';
import { Banner } from '../../../components/ui/Banner';
import { Row, RowList } from '../../../components/ui/RowList';
import { Screen } from '../../../components/ui/Screen';
import { supabaseConfig } from '../../../config';
import { t, type MessageKey } from '../../../i18n';
import { publisher } from '../../../legal/publisher';
import { regionLabel, timezoneLabel } from '../../../preferences/options';
import { reminderPref } from '../../../reminders/reminders';
import { lockPref } from '../../../security/lock';
import { useAppearancePreference, useTheme } from '../../../theme/ThemeProvider';

function Section({ title, children }: { title: string; children: ReactNode }) {
  const { space } = useTheme();
  return (
    <View style={{ gap: space[2] }}>
      <ThemedText variant="label" tone="secondary" accessibilityRole="header" style={{ paddingHorizontal: space[2] }}>
        {title}
      </ThemedText>
      {children}
    </View>
  );
}

/** Ayarlar (önizleme Ayarlar ekranı). Yalnızca çalışan satırlar dokunulabilir. */
export default function Settings() {
  const { space } = useTheme();
  const router = useRouter();
  const { session, signOut } = useAuth();
  const { profile, cycle } = useAccount();
  const [preference] = useAppearancePreference();
  const reminders = reminderPref.use();
  const locked = lockPref.use() === session?.user.id;
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);

  const doSignOut = async () => {
    setError(null);
    setSigningOut(true);
    try {
      await signOut();
      // Kök düzen kullanıcıyı karşılama ekranına geçirir.
    } catch (e) {
      const key = toActionError(e).key;
      setError(key === 'error.network' ? 'settings.signOutFailed' : key);
      setSigningOut(false);
    }
  };

  const confirmSignOut = () =>
    Alert.alert(t('settings.signOutTitle'), t('settings.signOutBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('settings.signOut'), style: 'destructive', onPress: doSignOut },
    ]);

  const server = supabaseConfig.ok && supabaseConfig.config.isLocal ? t('settings.server.local') : t('settings.server.remote');

  return (
    <Screen withHeader testID="settings-screen">
      {error ? <Banner tone="bad" message={t(error)} testID="settings-error" /> : null}

      <Section title={t('settings.profile')}>
        <RowList>
          <Row label={t('settings.name')} value={profile.displayName ?? '—'} />
          <Row label={t('settings.email')} value={session?.user.email ?? '—'} divider />
        </RowList>
      </Section>

      <Section title={t('settings.title')}>
        <RowList>
          <Row
            label={t('settings.appearance.title')}
            value={t(APPEARANCE_LABEL[preference])}
            onPress={() => router.push('/settings/appearance')}
            testID="open-appearance"
          />
          <Row
            label={t('settings.preferences')}
            value={regionLabel(profile.region)}
            detail={`${timezoneLabel(profile.timezone)} · ${profile.currency}`}
            onPress={() => router.push('/settings/preferences')}
            divider
            testID="open-preferences"
          />
          <Row
            label={t('settings.cycle')}
            value={cycle ? t('settings.cycleValue', { day: cycle.payday }) : '—'}
            onPress={() => router.push('/settings/cycle')}
            divider
            testID="open-cycle"
          />
          <Row label={t('reminder.setting')} icon="bell" value={reminders.enabled ? t('common.on') : t('common.off')} onPress={() => router.push('/settings/reminders')} divider testID="open-reminders" />
          <Row label={t('lock.setting')} icon="lock" value={locked ? t('common.on') : t('common.off')} onPress={() => router.push('/settings/security')} divider testID="open-security" />
        </RowList>
      </Section>

      <Section title={t('settings.a11y')}>
        <RowList>
          <Row label={t('settings.textSize')} value={t('settings.followsSystem')} />
          <Row label={t('settings.motion')} value={t('settings.followsSystem')} divider />
        </RowList>
      </Section>

      <Section title={t('settings.legal')}>
        <RowList>
          <Row label={t('legal.privacy')} icon="doc" onPress={() => router.push('/legal/privacy')} testID="open-privacy" />
          <Row label={t('legal.terms')} icon="doc" onPress={() => router.push('/legal/terms')} divider testID="open-terms" />
          {publisher.email ? <Row label={t('settings.support')} icon="mail" value={publisher.email} onPress={() => void Linking.openURL(`mailto:${publisher.email}`).catch(() => {})} divider testID="open-support" /> : null}
        </RowList>
      </Section>

      <Section title={t('settings.account')}>
        <RowList>
          <Row label={t('data.title')} detail={t('data.titleDetail')} icon="share" onPress={() => router.push('/settings/data')} testID="open-data" />
          <Row
            label={t('settings.signOut')}
            icon="logout"
            divider
            tone="danger"
            onPress={signingOut ? undefined : confirmSignOut}
            disabled={signingOut}
            testID="sign-out"
          />
        </RowList>
      </Section>

      <ThemedText variant="caption" tone="secondary" style={{ textAlign: 'center', paddingHorizontal: space[2] }}>
        {t('settings.build', { version: Constants.expoConfig?.version ?? '0.0.0', server })}
      </ThemedText>
    </Screen>
  );
}
