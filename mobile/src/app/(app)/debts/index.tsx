import { debtTotals, summarizeDebt, type DebtDirection } from '@tempo/financial-engine';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useAccount } from '../../../auth/AuthProvider';
import { Loadable } from '../../../components/finance/Loadable';
import { ThemedText } from '../../../components/ThemedText';
import { Button } from '../../../components/ui/Button';
import { Row, RowList } from '../../../components/ui/RowList';
import { Screen } from '../../../components/ui/Screen';
import { Segmented } from '../../../components/ui/Segmented';
import { EmptyState } from '../../../components/ui/States';
import type { DebtData } from '../../../data/debts';
import { useDebts } from '../../../data/hooks';
import { t } from '../../../i18n';
import { money } from '../../../lib/amount';
import { formatDate, todayIn } from '../../../lib/dates';
import { useTheme } from '../../../theme/ThemeProvider';

function Body({ data }: { data: DebtData }) {
  const { space } = useTheme();
  const router = useRouter();
  const { profile } = useAccount();
  const today = todayIn(profile.timezone);
  const [direction, setDirection] = useState<DebtDirection>('lent');
  const totals = debtTotals(data.debts, today, profile.currency);
  const rows = data.debts.filter((d) => d.direction === direction).map((d) => ({ d, s: summarizeDebt(d, today) }));
  const open = rows.filter(({ s }) => s.status !== 'settled');
  const settled = rows.filter(({ s }) => s.status === 'settled');
  const add = () => router.push({ pathname: '/debts/new', params: { direction } });

  if (data.debts.length === 0) {
    return (
      <EmptyState icon="transfer" title={t('debts.empty.title')} body={t('debts.empty.body')} testID="debts-empty">
        <Button label={t('debts.add')} onPress={add} testID="debts-add" />
      </EmptyState>
    );
  }
  const list = (items: typeof rows) => (
    <RowList>
      {items.map(({ d, s }, i) => (
        <Row
          key={d.id}
          label={d.person}
          detail={[t(`debt.status.${s.status}`), s.status === 'settled' ? null : s.effectiveDueOn ? t('debts.due', { date: formatDate(s.effectiveDueOn, today) }) : t('debts.noDue')].filter(Boolean).join(' · ')}
          value={money(s.status === 'settled' ? d.principal : s.outstanding, d.currency)}
          divider={i > 0}
          onPress={() => router.push(`/debts/${d.id}`)}
          testID={`debt-${d.id}`}
        />
      ))}
    </RowList>
  );
  return (
    <>
      <RowList testID="debts-totals">
        <Row label={t('debts.receivable')} value={money(totals.receivable, profile.currency)} testID="debts-receivable" />
        <Row label={t('debts.payable')} value={money(totals.payable, profile.currency)} divider testID="debts-payable" />
      </RowList>
      <Segmented
        label={t('debts.title')}
        segments={[
          { value: 'lent', label: t('debts.lent') },
          { value: 'borrowed', label: t('debts.borrowed') },
        ]}
        value={direction}
        onChange={setDirection}
        testID="debts-direction"
      />
      {open.length > 0 ? list(open) : <ThemedText tone="secondary">{t('debts.noneOpen')}</ThemedText>}
      <Button variant="secondary" label={t('debts.add')} onPress={add} testID="debts-add" />
      {settled.length > 0 ? (
        <View style={{ gap: space[2] }}>
          <ThemedText variant="label" tone="secondary" accessibilityRole="header" style={styles.pad}>
            {t('debts.settled')}
          </ThemedText>
          {list(settled)}
        </View>
      ) : null}
      <ThemedText variant="caption" tone="secondary">
        {t('debts.note')}
      </ThemedText>
    </>
  );
}

/** Kişisel borç ve alacaklar; kalan tutar ve durum motorun `summarizeDebt` çıktısıdır. */
export default function Debts() {
  const debts = useDebts();
  return (
    <Screen withHeader testID="debts-screen">
      <Loadable state={debts} testID="debts">
        {() => <Body data={debts.data!} />}
      </Loadable>
    </Screen>
  );
}

const styles = StyleSheet.create({ pad: { paddingHorizontal: 8 } });
