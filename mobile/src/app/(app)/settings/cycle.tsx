import { useState } from 'react';

import { toActionError, useAccount, useAuth } from '../../../auth/AuthProvider';
import { CycleFields, type CycleDraft } from '../../../components/forms/CycleFields';
import { Banner } from '../../../components/ui/Banner';
import { Button } from '../../../components/ui/Button';
import { Screen } from '../../../components/ui/Screen';
import { t, type MessageKey } from '../../../i18n';

/** Ayarlar › Maaş günü: aylık dönemin günü ve hafta sonu kuralı. */
export default function CycleScreen() {
  const { profile, cycle } = useAccount();
  const { updateCycle } = useAuth();
  const [draft, setDraft] = useState<CycleDraft>({
    payday: cycle?.payday ?? null,
    adjust: cycle?.adjust ?? 'previous_business_day',
  });
  const [status, setStatus] = useState<{ kind: 'ok' } | { kind: 'bad'; key: MessageKey } | null>(null);
  const [saving, setSaving] = useState(false);
  const dirty = draft.payday !== (cycle?.payday ?? null) || draft.adjust !== (cycle?.adjust ?? 'previous_business_day');

  const save = async () => {
    if (!draft.payday) return;
    setStatus(null);
    setSaving(true);
    try {
      await updateCycle({ payday: draft.payday, adjust: draft.adjust });
      setStatus({ kind: 'ok' });
    } catch (e) {
      setStatus({ kind: 'bad', key: toActionError(e).key });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen withHeader testID="cycle-screen">
      <CycleFields
        value={draft}
        onChange={(next) => {
          setDraft(next);
          setStatus(null);
        }}
        timezone={profile.timezone}
      />
      {status?.kind === 'ok' ? <Banner tone="ok" message={t('common.saved')} testID="cycle-saved" /> : null}
      {status?.kind === 'bad' ? <Banner tone="bad" message={t(status.key)} testID="cycle-error" /> : null}
      <Button label={t('common.save')} onPress={save} disabled={!dirty || !draft.payday} loading={saving} testID="cycle-save" />
    </Screen>
  );
}
