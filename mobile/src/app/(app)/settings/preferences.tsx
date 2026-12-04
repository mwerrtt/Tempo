import { useState } from 'react';

import { toActionError, useAccount, useAuth } from '../../../auth/AuthProvider';
import { PreferenceFields } from '../../../components/forms/PreferenceFields';
import { Banner } from '../../../components/ui/Banner';
import { Button } from '../../../components/ui/Button';
import { Screen } from '../../../components/ui/Screen';
import type { Preferences } from '../../../data/account';
import { t, type MessageKey } from '../../../i18n';
import { useActiveCurrencies } from '../../../preferences/useCurrencies';

/** Ayarlar › Dil ve bölge: profil tercihleri sunucuya yazılır (RLS: yalnızca kendi satırı). */
export default function PreferencesScreen() {
  const { profile } = useAccount();
  const { updatePreferences } = useAuth();
  const currencies = useActiveCurrencies();
  const [draft, setDraft] = useState<Preferences>({
    locale: profile.locale,
    region: profile.region,
    timezone: profile.timezone,
    currency: profile.currency,
  });
  const [status, setStatus] = useState<{ kind: 'ok' } | { kind: 'bad'; key: MessageKey } | null>(null);
  const [saving, setSaving] = useState(false);
  const dirty =
    draft.region !== profile.region || draft.timezone !== profile.timezone || draft.currency !== profile.currency;

  const save = async () => {
    setStatus(null);
    setSaving(true);
    try {
      await updatePreferences(draft);
      setStatus({ kind: 'ok' });
    } catch (e) {
      setStatus({ kind: 'bad', key: toActionError(e).key });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen withHeader testID="preferences-screen">
      <PreferenceFields
        value={draft}
        onChange={(next) => {
          setDraft(next);
          setStatus(null);
        }}
        currencies={currencies.codes}
        currencyLoadFailed={currencies.failed}
      />
      {status?.kind === 'ok' ? <Banner tone="ok" message={t('common.saved')} testID="preferences-saved" /> : null}
      {status?.kind === 'bad' ? <Banner tone="bad" message={t(status.key)} testID="preferences-error" /> : null}
      <Button label={t('common.save')} onPress={save} disabled={!dirty} loading={saving} testID="preferences-save" />
    </Screen>
  );
}
