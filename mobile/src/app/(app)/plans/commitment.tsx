import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { Loadable } from '../../../components/finance/Loadable';
import { PlanForm } from '../../../components/finance/PlanForm';
import { Banner } from '../../../components/ui/Banner';
import { Screen } from '../../../components/ui/Screen';
import { usePlans } from '../../../data/hooks';
import { t } from '../../../i18n';

/** Sabit gider: yeni (parametresiz) ya da düzenleme (`id`). */
export default function CommitmentPlan() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const plans = usePlans();
  return (
    <Screen withHeader testID="plan-commitment-screen">
      <Stack.Screen options={{ title: id ? t('plan.form.editCommitment') : t('plan.form.newCommitment') }} />
      <Loadable state={plans} testID="plan-commitment">
        {() => {
          if (!id) return <PlanForm kind="commitment" onSaved={() => router.back()} />;
          const existing = plans.data?.commitments.find((p) => p.id === id);
          return existing ? (
            <PlanForm key={existing.id} kind="commitment" existing={existing} onSaved={() => router.back()} />
          ) : (
            <Banner tone="bad" message={t('error.notFound')} />
          );
        }}
      </Loadable>
    </Screen>
  );
}
