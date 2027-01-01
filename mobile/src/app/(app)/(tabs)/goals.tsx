import { sumMinor } from '@tempo/financial-engine';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { GoalSteps } from '../../../components/charts/GoalSteps';
import { GOAL_TONE } from '../../../components/finance/goalTone';
import { Loadable } from '../../../components/finance/Loadable';
import { ThemedText } from '../../../components/ThemedText';
import { Badge } from '../../../components/ui/Badge';
import { Banner } from '../../../components/ui/Banner';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { IconButton, ProgressBar } from '../../../components/ui/Controls';
import { Row, RowList, useRowStyle } from '../../../components/ui/RowList';
import { Screen } from '../../../components/ui/Screen';
import { Section } from '../../../components/ui/Section';
import { EmptyState } from '../../../components/ui/States';
import { evaluateGoal, goalPercent } from '../../../data/goalView';
import { useCycleView, type CycleView } from '../../../data/hooks';
import { t } from '../../../i18n';
import { money } from '../../../lib/amount';
import { formatDate } from '../../../lib/dates';
import { useStackedLayout } from '../../../theme/textScale';
import { useTheme } from '../../../theme/ThemeProvider';

function GoalsBody({ view }: { view: CycleView }) {
  const { space } = useTheme();
  const rowStyle = useRowStyle();
  const router = useRouter();
  const stacked = useStackedLayout();
  const active = view.goals.filter((g) => g.completedAt === null);
  const closed = view.goals.filter((g) => g.completedAt !== null);

  if (view.goals.length === 0) {
    return (
      <EmptyState icon="goal" title={t('goals.empty.title')} body={t('goals.empty.body')} testID="goals-empty">
        <Button label={t('goals.add')} onPress={() => router.push('/goals/edit')} testID="goals-empty-add" />
      </EmptyState>
    );
  }

  const planned = sumMinor(view.ctx.input.savings.map((s) => s.planned));
  const contributed = sumMinor(view.ctx.input.savings.map((s) => s.contributed));
  const evaluated = active.map((g) => ({ g, e: evaluateGoal(g, view.today) }));
  const risky = evaluated.find(({ e }) => (e.suggestion?.extraMonthlyNeeded ?? 0) > 0);

  return (
    <>
      {planned > 0 || contributed > 0 ? (
        <Card testID="goals-cycle" gap={space[3]}>
          <View style={[styles.head, stacked && styles.column, { gap: space[2] }]}>
            <ThemedText variant="heading" style={!stacked && styles.fill}>
              {t('goals.thisCycle')}
            </ThemedText>
            <ThemedText variant="amount" testID="goals-cycle-amount">
              {t('goals.ofPlan', { done: money(contributed, view.currency), planned: money(planned, view.currency) })}
            </ThemedText>
          </View>
          <ProgressBar value={contributed} max={Math.max(planned, contributed, 1)} label={t('goals.thisCycle')} testID="goals-cycle-bar" />
          <ThemedText variant="caption" tone="secondary">
            {t('goals.thisCycleNote')}
          </ThemedText>
        </Card>
      ) : null}

      {active.length > 0 ? (
        <RowList testID="goals-grid">
          {evaluated.map(({ g, e }, i) => {
            const pct = goalPercent(g);
            const status = t(`goal.status.${e.status}`);
            return (
              <Pressable
                key={g.id}
                accessibilityRole="button"
                accessibilityLabel={t('goal.a11y', { name: g.name, p: pct, saved: money(g.saved, g.currency), target: money(g.target, g.currency), status })}
                onPress={() => router.push(`/goals/${g.id}`)}
                testID={`goal-card-${g.id}`}
                style={({ pressed }) => [stacked ? styles.column : styles.head, rowStyle(pressed, i > 0), { gap: space[4], paddingVertical: space[5] }]}
              >
                <View style={[!stacked && styles.fill, { gap: space[1] }]}>
                  <ThemedText variant="bodyStrong" numberOfLines={stacked ? 3 : 2}>
                    {g.name}
                  </ThemedText>
                  <ThemedText variant="caption" tone="secondary">
                    {t('goals.ofPlan', { done: money(g.saved, g.currency), planned: money(g.target, g.currency) })}
                  </ThemedText>
                  <View style={{ marginTop: space[1] }}>
                    <Badge label={status} tone={GOAL_TONE[e.status]} />
                  </View>
                </View>
                <View style={[!stacked && styles.steps, { gap: space[1] }]}>
                  <ThemedText variant="heading">{`%${pct}`}</ThemedText>
                  <GoalSteps percent={pct} height={48} />
                </View>
              </Pressable>
            );
          })}
        </RowList>
      ) : null}

      {risky?.e.suggestion && risky.g.deadline ? (
        <Banner
          tone="info"
          message={t('goal.tip', { extra: money(risky.e.suggestion.extraMonthlyNeeded, risky.g.currency), name: risky.g.name, deadline: formatDate(risky.g.deadline, view.today) })}
          testID="goals-tip"
        />
      ) : null}

      <Button variant="secondary" label={t('goals.add')} onPress={() => router.push('/goals/edit')} testID="goals-add" />

      {closed.length > 0 ? (
        <Section title={t('goals.closed')}>
          <RowList>
            {closed.map((g, i) => (
              <Row key={g.id} label={g.name} value={money(g.saved, g.currency)} divider={i > 0} onPress={() => router.push(`/goals/${g.id}`)} testID={`goal-closed-${g.id}`} />
            ))}
          </RowList>
        </Section>
      ) : null}
    </>
  );
}

/** Birikim hedefleri: bu dönemin planı, basamaklar ve gecikme önerisi. Rakamlar motordan gelir. */
export default function Goals() {
  const { space } = useTheme();
  const router = useRouter();
  const data = useCycleView();
  return (
    <Screen aboveTabBar testID="goals-screen">
      <View style={[styles.head, { gap: space[3] }]}>
        <ThemedText variant="title" accessibilityRole="header" style={styles.fill}>
          {t('tabs.goals')}
        </ThemedText>
        <IconButton icon="plus" label={t('goals.add')} onPress={() => router.push('/goals/edit')} testID="goals-new" />
      </View>
      <Loadable state={data} testID="goals">
        {() => (data.view ? <GoalsBody view={data.view} /> : null)}
      </Loadable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center' },
  column: { flexDirection: 'column', alignItems: 'flex-start' },
  fill: { flex: 1 },
  steps: { alignItems: 'flex-end' },
});
