import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { useAccount } from '../../../auth/AuthProvider';
import { ThemedText } from '../../../components/ThemedText';
import { Banner } from '../../../components/ui/Banner';
import { Button } from '../../../components/ui/Button';
import { Row, RowList } from '../../../components/ui/RowList';
import { Screen } from '../../../components/ui/Screen';
import { TextField } from '../../../components/ui/TextField';
import { acceptInvite, parseInviteToken, previewInvite, type InvitePreview } from '../../../data/groups';
import { useAction } from '../../../data/hooks';
import { KEYS, useFinance } from '../../../data/store';
import { t, type MessageKey } from '../../../i18n';

/** Davet bağlantısı ya da kodu. Hangi gruba girileceği gösterilmeden katılım yapılmaz. */
export default function GroupJoin() {
  const router = useRouter();
  const { token: param } = useLocalSearchParams<{ token?: string }>();
  const { client } = useFinance();
  const { profile } = useAccount();
  const action = useAction();
  const [text, setText] = useState(param ?? '');
  const [found, setFound] = useState<{ token: string; preview: InvitePreview } | null>(null);
  const [display, setDisplay] = useState(profile.displayName ?? '');
  const [error, setError] = useState<MessageKey | null>(null);

  const check = () => {
    const token = parseInviteToken(text);
    if (!token) return setError('join.invalid');
    setError(null);
    void action.run('check', async () => setFound({ token, preview: await previewInvite(client, token) })).then((ok) => {
      if (!ok) setFound(null);
    });
  };
  const join = () => {
    if (!found) return;
    if (!display.trim()) return setError('validation.nameRequired');
    let id = '';
    void action.run('join', async () => (id = await acceptInvite(client, found.token, display)), [KEYS.groups]).then((ok) => ok && router.replace(`/groups/${id}`));
  };
  // Geçersiz, süresi dolmuş ve iptal edilmiş davet aynı mesajı verir (ipucu yok).
  const failure = error ?? (action.error === 'error.invalidData' ? 'join.expired' : action.error);

  return (
    <Screen withHeader testID="group-join-screen">
      <ThemedText>{t('join.body')}</ThemedText>
      <TextField
        label={t('join.code')}
        value={text}
        onChangeText={(v) => {
          setText(v);
          setFound(null);
        }}
        autoCapitalize="none"
        autoCorrect={false}
        testID="join-code"
      />
      {found ? (
        <>
          <RowList testID="join-preview">
            <Row label={t('group.name')} value={found.preview.name} />
            <Row label={t('group.members')} value={t('group.memberCount', { n: found.preview.memberCount })} divider />
          </RowList>
          {found.preview.alreadyMember ? (
            <Button label={t('join.open')} onPress={() => router.replace(`/groups/${found.preview.groupId}`)} testID="join-open" />
          ) : (
            <>
              <TextField label={t('group.displayName')} value={display} onChangeText={setDisplay} maxLength={60} hint={t('group.displayNameHint')} testID="join-display" />
              <ThemedText variant="caption" tone="secondary">
                {t('join.visibility')}
              </ThemedText>
            </>
          )}
        </>
      ) : null}
      {failure ? <Banner tone="bad" message={t(failure)} testID="join-error" /> : null}
      {!found ? (
        <Button label={t('join.check')} onPress={check} loading={action.busy !== null} disabled={action.busy !== null} testID="join-check" />
      ) : !found.preview.alreadyMember ? (
        <Button label={t('join.accept')} onPress={join} loading={action.busy !== null} disabled={action.busy !== null} testID="join-accept" />
      ) : null}
    </Screen>
  );
}
