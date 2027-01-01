import { useState } from 'react';
import { View } from 'react-native';

import { toActionError, useAuth } from '../../auth/AuthProvider';
import { CycleFields, type CycleDraft } from '../../components/forms/CycleFields';
import { PreferenceFields } from '../../components/forms/PreferenceFields';
import { ThemedText } from '../../components/ThemedText';
import { Banner } from '../../components/ui/Banner';
import { Button } from '../../components/ui/Button';
import { ProgressBar } from '../../components/ui/Controls';
import { Screen } from '../../components/ui/Screen';
import type { Preferences } from '../../data/account';
import { t, type MessageKey } from '../../i18n';
import { suggestedPreferences } from '../../preferences/options';
import { useActiveCurrencies } from '../../preferences/useCurrencies';
import { useTheme } from '../../theme/ThemeProvider';

const STEPS = 2;

/**
 * İlk kurulum (USER_FLOWS §1). Adım 1: dil, bölge, saat dilimi ve para birimi
 * (cihazdan önerilir). Adım 2: maaş günü ve hafta sonu kuralı; dönem önizlemesi
 * motordan hesaplanır. "Tamamla" ikisini tek RPC ile kaydeder (ADR-035).
 */
export default function Onboarding() {
  const { space } = useTheme();
  const { completeOnboarding } = useAuth();
  const currencies = useActiveCurrencies();
  const [step, setStep] = useState(1);
  const [prefs, setPrefs] = useState<Preferences>(() => suggestedPreferences());
  const [cycle, setCycle] = useState<CycleDraft>({ payday: null, adjust: 'previous_business_day' });
  const [error, setError] = useState<MessageKey | null>(null);
  const [saving, setSaving] = useState(false);

  // Cihazın para birimi sunucu listesinde yoksa TRY'ye düşülür.
  const currency =
    currencies.codes && !currencies.codes.includes(prefs.currency) ? 'TRY' : prefs.currency;
  const effective = currency === prefs.currency ? prefs : { ...prefs, currency };

  const finish = async () => {
    if (!cycle.payday) return;
    setError(null);
    setSaving(true);
    try {
      await completeOnboarding(effective, { payday: cycle.payday, adjust: cycle.adjust });
      // Kök düzen onboarded_at dolunca uygulamaya geçer; bu ekran kapanır.
    } catch (e) {
      setError(toActionError(e).key);
      setSaving(false);
    }
  };

  return (
    <Screen testID={`onboarding-step-${step}`} scrollToTopKey={step}>
      <View style={{ gap: space[2] }}>
        <ThemedText variant="label" tone="secondary">
          {t('onboarding.step', { i: step, n: STEPS })}
        </ThemedText>
        <ProgressBar value={step} max={STEPS} label={t('onboarding.step', { i: step, n: STEPS })} />
      </View>

      {step === 1 ? (
        <>
          <View style={{ gap: space[2] }}>
            <ThemedText variant="title" accessibilityRole="header">
              {t('onboarding.prefs.title')}
            </ThemedText>
            <ThemedText tone="secondary">{t('onboarding.prefs.body')}</ThemedText>
          </View>
          <PreferenceFields
            value={effective}
            onChange={setPrefs}
            currencies={currencies.codes}
            currencyLoadFailed={currencies.failed}
          />
          <ThemedText variant="caption" tone="secondary">
            {t('prefs.fromDevice')}
          </ThemedText>
          <Button label={t('common.continue')} onPress={() => setStep(2)} testID="onboarding-continue" />
        </>
      ) : (
        <>
          <View style={{ gap: space[2] }}>
            <ThemedText variant="title" accessibilityRole="header">
              {t('onboarding.cycle.title')}
            </ThemedText>
            <ThemedText tone="secondary">{t('onboarding.cycle.body')}</ThemedText>
          </View>
          <CycleFields value={cycle} onChange={setCycle} timezone={effective.timezone} />
          {error ? <Banner tone="bad" message={t(error)} testID="onboarding-error" /> : null}
          <View style={{ gap: space[2] }}>
            <Button
              label={t('onboarding.finish')}
              onPress={finish}
              disabled={!cycle.payday}
              loading={saving}
              testID="onboarding-finish"
            />
            <Button label={t('onboarding.back')} variant="text" onPress={() => setStep(1)} testID="onboarding-back" />
          </View>
        </>
      )}
    </Screen>
  );
}
