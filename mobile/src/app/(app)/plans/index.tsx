import { useRouter } from 'expo-router';

import { useAccount } from '../../../auth/AuthProvider';
import { Loadable } from '../../../components/finance/Loadable';
import { ruleLabel } from '../../../components/finance/planText';
import { ThemedText } from '../../../components/ThemedText';
import { Badge } from '../../../components/ui/Badge';
import { Banner } from '../../../components/ui/Banner';
import { Button } from '../../../components/ui/Button';
import { Row, RowList } from '../../../components/ui/RowList';
import { Screen } from '../../../components/ui/Screen';
import { Section } from '../../../components/ui/Section';
import { usePlans } from '../../../data/hooks';
import { t } from '../../../i18n';
import { money } from '../../../lib/amount';
import { useTheme } from '../../../theme/ThemeProvider';

/** Gelir planları ve sabit giderler. Plan para yatırmaz; gerçekleşen kayıtla eşleşir. */
export default function Plans() {
  const { space } = useTheme();
  const router = useRouter();
  const { profile } = useAccount();
  const plans = usePlans();
  return (
    <Screen withHeader testID="plans-screen">
      <Loadable state={plans} testID="plans">
        {() => {
          const { incomes, commitments } = plans.data ?? { incomes: [], commitments: [] };
          const foreign = [...incomes, ...commitments].filter((p) => p.currency !== profile.currency).length;
          return (
            <>
              <ThemedText tone="secondary" style={{ paddingHorizontal: space[2] }}>
                {t('plans.note')}
              </ThemedText>
              {foreign > 0 ? <Banner tone="info" message={t('plans.foreign', { n: foreign })} /> : null}
              <Section title={t('plans.incomes')} testID="plans-incomes">
                <RowList>
                  {incomes.length === 0 ? <Row label={t('plans.noIncome')} /> : null}
                  {incomes.map((p, i) => (
                    <Row
                      key={p.id}
                      label={p.name}
                      value={money(p.amount, p.currency)}
                      detail={ruleLabel(p.recurrence)}
                      end={p.certainty === 'estimated' ? <Badge label={t('plans.estimated')} /> : undefined}
                      divider={i > 0}
                      onPress={() => router.push({ pathname: '/plans/income', params: { id: p.id } })}
                      testID={`plan-income-${p.name}`}
                    />
                  ))}
                </RowList>
                <Button variant="secondary" label={t('plans.addIncome')} onPress={() => router.push('/plans/income')} testID="plans-add-income" />
              </Section>
              <Section title={t('plans.commitments')} testID="plans-commitments">
                <RowList>
                  {commitments.length === 0 ? <Row label={t('plans.noCommitment')} /> : null}
                  {commitments.map((p, i) => (
                    <Row
                      key={p.id}
                      label={p.name}
                      value={money(p.amount, p.currency)}
                      detail={`${t(`commitment.kind.${p.kind as 'rent'}`)} · ${ruleLabel(p.recurrence)}`}
                      divider={i > 0}
                      onPress={() => router.push({ pathname: '/plans/commitment', params: { id: p.id } })}
                      testID={`plan-commitment-${p.name}`}
                    />
                  ))}
                </RowList>
                <Button
                  variant="secondary"
                  label={t('plans.addCommitment')}
                  onPress={() => router.push('/plans/commitment')}
                  testID="plans-add-commitment"
                />
              </Section>
            </>
          );
        }}
      </Loadable>
    </Screen>
  );
}
