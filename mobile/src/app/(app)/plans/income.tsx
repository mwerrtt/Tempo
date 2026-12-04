import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { Loadable } from '../../../components/finance/Loadable';
import { PlanForm } from '../../../components/finance/PlanForm';
import { Banner } from '../../../components/ui/Banner';
import { Screen } from '../../../components/ui/Screen';
import { usePlans } from '../../../data/hooks';
import { t } from '../../../i18n';

/** Gelir planı: yeni (parametresiz) ya da düzenleme (`id`). */
export default function IncomePlan() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const plans = usePlans();
  return (
    <Screen withHeader testID="plan-income-screen">
      <Stack.Screen options={{ title: id ? t('plan.form.editIncome') : t('plan.form.newIncome') }} />
      <Loadable state={plans} testID="plan-income">
        {() => {
          if (!id) return <PlanForm kind="income" onSaved={() => router.back()} />;
          const existing = plans.data?.incomes.find((p) => p.id === id);
          return existing ? (
            <PlanForm key={existing.id} kind="income" existing={existing} onSaved={() => router.back()} />
          ) : (
            <Banner tone="bad" message={t('error.notFound')} />
          );
        }}
      </Loadable>
    </Screen>
  );
}
