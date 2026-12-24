import { sumMinor } from '@tempo/financial-engine';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Loadable } from '../../../components/finance/Loadable';
import { ThemedText } from '../../../components/ThemedText';
import { Badge, type BadgeTone } from '../../../components/ui/Badge';
import { Banner } from '../../../components/ui/Banner';
import { ProgressBar } from '../../../components/ui/Controls';
import { Row, RowList } from '../../../components/ui/RowList';
import { Screen } from '../../../components/ui/Screen';
import { Section } from '../../../components/ui/Section';
import { categoryLabel, useCycleView, type CycleView } from '../../../data/hooks';
import { t } from '../../../i18n';
import { money } from '../../../lib/amount';
import { useTheme } from '../../../theme/ThemeProvider';

const TONE: Record<string, BadgeTone> = { ok: 'ok', warning: 'warn', exceeded: 'bad' };

function Body({ view }: { view: CycleView }) {
  const { color, space, borderWidth } = useTheme();
  const router = useRouter();
  const { evaluation, currency, categories, limits } = view;
  const { plan } = evaluation;
  const name = (id: string) => categoryLabel(categories.find((c) => c.id === id));
  const open = (id: string) => router.push({ pathname: '/budgets/edit', params: { category: id } });
  const limited = new Set(limits.map((l) => l.categoryId));
  const free = categories.filter((c) => c.kind === 'expense' && c.archivedAt === null && !limited.has(c.id));
  const foreign = limits.filter((l) => l.currency !== currency);
  const total = sumMinor(evaluation.categories.map((c) => c.limit));
  return (
    <>
      <Section title={t('budgets.plan')} testID="budgets-plan">
        <RowList>
          <Row label={t('budgets.income')} value={money(plan.plannedIncome, currency)} />
          <Row label={t('budgets.fixed')} value={`−${money(plan.commitmentsTotal, currency)}`} divider />
          <Row label={t('budgets.savings')} value={`−${money(plan.savingsReserved, currency)}`} divider />
          <Row label={t('budgets.free')} value={money(plan.discretionaryPool, currency)} divider testID="budgets-free" />
        </RowList>
        <ThemedText variant="caption" tone="secondary" style={{ paddingHorizontal: space[2] }}>
          {t('budgets.planNote')}
        </ThemedText>
      </Section>
      {total > plan.discretionaryPool && evaluation.categories.length > 0 ? (
        <Banner tone="warn" message={t('budgets.overPool', { x: money(total - Math.max(0, plan.discretionaryPool), currency) })} testID="budgets-over-pool" />
      ) : null}

      <Section title={t('budgets.limits')} testID="budgets-limits">
        <RowList>
          {evaluation.categories.length + foreign.length === 0 ? <Row label={t('budgets.none')} /> : null}
          {evaluation.categories.map((c, i) => {
            const label = name(c.categoryId);
            const status = t(`budgets.state.${c.state}`);
            return (
              <Pressable
                key={c.categoryId}
                accessibilityRole="button"
                accessibilityLabel={`${label}, ${t('goals.ofPlan', { done: money(c.spent, currency), planned: money(c.limit, currency) })}, ${status}`}
                onPress={() => open(c.categoryId)}
                testID={`budget-${c.categoryId}`}
                style={({ pressed }) => [
                  { padding: space[4], paddingHorizontal: space[5], gap: space[2], backgroundColor: pressed ? color.bg.surfaceMuted : 'transparent' },
                  i > 0 && { borderTopWidth: borderWidth.hairline, borderTopColor: color.border.divider },
                ]}
              >
                <View style={[styles.row, { gap: space[2] }]}>
                  <ThemedText variant="bodyStrong" style={styles.fill}>
                    {label}
                  </ThemedText>
                  <Badge label={status} tone={TONE[c.state]} />
                </View>
                <ProgressBar value={c.spent} max={c.limit} label={label} tone="spend" />
                <ThemedText variant="caption" tone="secondary">
                  {c.remaining >= 0
                    ? t('budgets.left', { spent: money(c.spent, currency), limit: money(c.limit, currency), rest: money(c.remaining, currency) })
                    : t('budgets.over', { spent: money(c.spent, currency), limit: money(c.limit, currency), over: money(-c.remaining, currency) })}
                </ThemedText>
              </Pressable>
            );
          })}
          {foreign.map((l, i) => (
            <Row key={l.categoryId} label={name(l.categoryId)} detail={t('budgets.foreign')} value={money(l.limit, l.currency)} divider={i > 0 || evaluation.categories.length > 0} onPress={() => open(l.categoryId)} testID={`budget-${l.categoryId}`} />
          ))}
        </RowList>
      </Section>

      {free.length > 0 ? (
        <Section title={t('budgets.addLimit')}>
          <RowList>
            {free.map((c, i) => (
              <Row key={c.id} label={categoryLabel(c)} divider={i > 0} onPress={() => open(c.id)} testID={`budget-add-${c.systemKey ?? c.id}`} />
            ))}
          </RowList>
        </Section>
      ) : null}
    </>
  );
}

/** Harcama planı: dönemin havuzu ve isteğe bağlı kategori sınırları. */
export default function Budgets() {
  const data = useCycleView();
  return (
    <Screen withHeader testID="budgets-screen">
      <Loadable state={data} testID="budgets">
        {() => (data.view ? <Body view={data.view} /> : <Banner tone="info" message={t('today.noCycle')} />)}
      </Loadable>
    </Screen>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center' }, fill: { flex: 1 } });
