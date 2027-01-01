import { useState } from 'react';
import { Alert } from 'react-native';

import { useAccount, useAuth } from '../../../auth/AuthProvider';
import { ThemedText } from '../../../components/ThemedText';
import { Banner } from '../../../components/ui/Banner';
import { Button } from '../../../components/ui/Button';
import { Screen } from '../../../components/ui/Screen';
import { Section } from '../../../components/ui/Section';
import { TextField } from '../../../components/ui/TextField';
import { useAction } from '../../../data/hooks';
import { deleteMyAccount, exportMyData } from '../../../data/privacy';
import { useFinance } from '../../../data/store';
import { t, type MessageKey } from '../../../i18n';
import { todayIn } from '../../../lib/dates';
import { shareTextFile, SharingUnavailableError } from '../../../lib/shareFile';
import { reminderPref } from '../../../reminders/reminders';
import { DEFAULT_REMINDERS } from '../../../reminders/plan';
import { lockPref } from '../../../security/lock';

/** Verilerim: dışa aktarma ve hesap silme (KVKK m.11, App Store 5.1.1(v)). */
export default function MyData() {
  const { client } = useFinance();
  const { session } = useAuth();
  const { profile } = useAccount();
  const action = useAction();
  const [password, setPassword] = useState('');
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);

  const download = () =>
    void action.run(
      'export',
      async () => {
        const json = await exportMyData(client);
        try {
          await shareTextFile(`tempo-verilerim-${todayIn(profile.timezone)}.json`, json, { mimeType: 'application/json', uti: 'public.json', title: t('data.export') });
        } catch (e) {
          if (e instanceof SharingUnavailableError) return setError('data.shareUnavailable');
          throw e;
        }
      },
      [],
    );

  const remove = () => {
    if (!password) return setError('data.passwordRequired');
    setError(null);
    Alert.alert(t('data.deleteTitle'), t('data.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('data.delete'),
        style: 'destructive',
        onPress: () =>
          void action.run('delete', () => deleteMyAccount(client, session?.user.email ?? '', password), []).then(async (ok) => {
            if (!ok) return;
            lockPref.set(null);
            reminderPref.set(DEFAULT_REMINDERS);
            // Sunucudaki oturum hesapla birlikte silindi; yalnızca cihazdaki kopya kaldırılır.
            await client.auth.signOut({ scope: 'local' });
          }),
      },
    ]);
  };

  return (
    <Screen withHeader testID="data-screen">
      <Section title={t('data.export')}>
        <ThemedText tone="secondary">{t('data.exportBody')}</ThemedText>
        <Button variant="secondary" label={t('data.export')} onPress={download} loading={action.busy === 'export'} disabled={action.busy !== null} testID="data-export" />
      </Section>
      <Section title={t('data.delete')}>
        <ThemedText tone="secondary">{t('data.deleteInfo')}</ThemedText>
        {open ? (
          <>
            <TextField label={t('auth.password')} value={password} onChangeText={setPassword} hint={t('data.passwordHint')} secureTextEntry secureToggle autoComplete="current-password" textContentType="password" testID="data-password" />
            <Button label={t('data.delete')} onPress={remove} loading={action.busy === 'delete'} disabled={action.busy !== null} testID="data-delete" />
          </>
        ) : (
          <Button variant="text" danger label={t('data.deleteStart')} onPress={() => setOpen(true)} disabled={action.busy !== null} testID="data-delete-open" />
        )}
      </Section>
      {error || action.error ? <Banner tone="bad" message={t((error ?? action.error)!)} testID="data-error" /> : null}
    </Screen>
  );
}
