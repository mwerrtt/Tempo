import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { PlanForm } from '../../components/finance/PlanForm';
import { WalletForm } from '../../components/finance/WalletForm';
import { ThemedText } from '../../components/ThemedText';
import { Button } from '../../components/ui/Button';
import { ProgressBar } from '../../components/ui/Controls';
import { Row, RowList } from '../../components/ui/RowList';
import { Screen } from '../../components/ui/Screen';
import { Section } from '../../components/ui/Section';
import { usePlans } from '../../data/hooks';
import { t } from '../../i18n';
import { money } from '../../lib/amount';
import { useTheme } from '../../theme/ThemeProvider';

const STEPS = 3;

/**
 * Atlanabilir kurulum: gelir planı → sabit giderler → ilk cüzdan. Cüzdan en sonda:
 * bu dönem tarihi geçmiş planlar (yatmış maaş, ödenmiş kira) bakiyeye yansımış
 * olarak işaretlenir; plan ve nakit iki kez sayılmaz (WalletForm).
 */
export default function Setup() {
  const { space } = useTheme();
  const router = useRouter();
  const plans = usePlans();
  const [step, setStep] = useState(1);
  const [formKey, setFormKey] = useState(0);
  const finish = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const next = () => (step < STEPS ? setStep(step + 1) : finish());

  const title = step === 1 ? 'setup.income.title' : step === 2 ? 'setup.commitments.title' : 'setup.wallet.title';
  const body = step === 1 ? 'setup.income.body' : step === 2 ? 'setup.commitments.body' : 'setup.wallet.body';
  const commitments = plans.data?.commitments ?? [];

  return (
    <Screen withHeader testID="setup-screen" scrollToTopKey={`${step}-${formKey}`}>
      <View style={{ gap: space[3] }}>
        <ThemedText variant="label" tone="secondary" testID="setup-step">
          {t('setup.step', { i: step, n: STEPS })}
        </ThemedText>
        <ProgressBar value={step} max={STEPS} label={t('setup.step', { i: step, n: STEPS })} />
        <ThemedText variant="title" accessibilityRole="header">
          {t(title)}
        </ThemedText>
        <ThemedText tone="secondary">{t(body)}</ThemedText>
      </View>

      {step === 1 ? <PlanForm kind="income" onSaved={next} testID="setup-income" /> : null}

      {step === 2 ? (
        <>
          {commitments.length > 0 ? (
            <Section title={t('setup.commitments.added')} testID="setup-commitments-added">
              <RowList>
                {commitments.map((c, i) => (
                  <Row key={c.id} label={c.name} value={money(c.amount, c.currency)} divider={i > 0} />
                ))}
              </RowList>
            </Section>
          ) : null}
          <PlanForm key={formKey} kind="commitment" onSaved={() => setFormKey((k) => k + 1)} testID="setup-commitment" />
          {commitments.length > 0 ? <Button label={t('setup.commitments.next')} onPress={next} testID="setup-commitments-next" /> : null}
        </>
      ) : null}

      {step === 3 ? <WalletForm onCreated={finish} testID="setup-wallet" /> : null}

      <Button variant="text" label={t('setup.skip')} onPress={next} testID="setup-skip" />
    </Screen>
  );
}
