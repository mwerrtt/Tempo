import { useState } from 'react';

import { ThemedText } from '../../../components/ThemedText';
import { Banner } from '../../../components/ui/Banner';
import { RowList } from '../../../components/ui/RowList';
import { Screen } from '../../../components/ui/Screen';
import { SwitchRow } from '../../../components/ui/SwitchRow';
import { useFinance } from '../../../data/store';
import { t, type MessageKey } from '../../../i18n';
import { authenticate, canLock, lockPref } from '../../../security/lock';

export default function Security() {
  const { userId } = useFinance();
  const enabled = lockPref.use() === userId;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  // Açarken de kapatırken de kimlik sorulur: açık kalmış telefonda kilit kaldırılamaz.
  const change = async (next: boolean) => {
    setBusy(true);
    setError(null);
    try {
      if (next && !(await canLock())) return setError('lock.unavailable');
      if (!(await authenticate())) return setError('lock.failed');
      if (!lockPref.set(next ? userId : null)) setError('settings.appearance.saveFailed');
    } catch {
      setError('lock.unavailable');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen withHeader testID="security-screen">
      <RowList>
        <SwitchRow label={t('lock.setting')} detail={t('lock.settingDetail')} value={enabled} onChange={(v) => void change(v)} disabled={busy} testID="lock-switch" />
      </RowList>
      {error ? <Banner tone="bad" message={t(error)} testID="lock-error" /> : null}
      <ThemedText variant="caption" tone="secondary">
        {t('lock.note')}
      </ThemedText>
    </Screen>
  );
}
