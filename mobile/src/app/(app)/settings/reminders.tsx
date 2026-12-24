import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking } from 'react-native';

import { ThemedText } from '../../../components/ThemedText';
import { Banner } from '../../../components/ui/Banner';
import { Button } from '../../../components/ui/Button';
import { Chip, ChipGroup } from '../../../components/ui/Chip';
import { Row, RowList } from '../../../components/ui/RowList';
import { Screen } from '../../../components/ui/Screen';
import { Section } from '../../../components/ui/Section';
import { SwitchRow } from '../../../components/ui/SwitchRow';
import { t } from '../../../i18n';
import { REMINDER_HOURS, type ReminderSettings } from '../../../reminders/plan';
import { askPermission, reminderPref } from '../../../reminders/reminders';

export default function Reminders() {
  const router = useRouter();
  const settings = reminderPref.use();
  const [denied, setDenied] = useState(false);
  const [unsaved, setUnsaved] = useState(false);
  const save = (next: Partial<ReminderSettings>) => setUnsaved(!reminderPref.set({ ...settings, ...next }));
  // İzin yalnızca kullanıcı hatırlatıcıyı açtığında istenir.
  const toggle = async (next: boolean) => {
    setDenied(false);
    if (next && !(await askPermission().catch(() => false))) return setDenied(true);
    save({ enabled: next });
  };
  return (
    <Screen withHeader testID="reminders-screen">
      <RowList>
        <SwitchRow label={t('reminder.setting')} detail={t('reminder.settingDetail')} value={settings.enabled} onChange={(v) => void toggle(v)} testID="reminders-switch" />
        {settings.enabled ? <SwitchRow label={t('reminder.showAmounts')} detail={t('reminder.showAmountsDetail')} value={settings.showAmounts} onChange={(v) => save({ showAmounts: v })} divider testID="reminders-amounts" /> : null}
      </RowList>
      {denied ? (
        <>
          <Banner tone="warn" message={t('reminder.denied')} testID="reminders-denied" />
          <Button variant="secondary" label={t('reminder.openSettings')} onPress={() => void Linking.openSettings()} testID="reminders-open-settings" />
        </>
      ) : null}
      {unsaved ? <Banner tone="warn" message={t('settings.appearance.saveFailed')} /> : null}
      {settings.enabled ? (
        <>
          <Section title={t('reminder.hour')}>
            <ChipGroup label={t('reminder.hour')}>
              {REMINDER_HOURS.map((h) => (
                <Chip key={h} label={`${String(h).padStart(2, '0')}.00`} selected={settings.hour === h} onPress={() => save({ hour: h })} testID={`reminders-hour-${h}`} />
              ))}
            </ChipGroup>
          </Section>
          <RowList>
            <Row label={t('today.plans')} detail={t('reminder.plansHint')} onPress={() => router.push('/plans')} />
          </RowList>
        </>
      ) : null}
      <ThemedText variant="caption" tone="secondary">
        {t('reminder.note')}
      </ThemedText>
    </Screen>
  );
}
