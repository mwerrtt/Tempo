import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useRef } from 'react';
import { Alert, View } from 'react-native';

import { describeRow } from '../../../components/finance/describe';
import { Loadable } from '../../../components/finance/Loadable';
import { EDITABLE_KINDS } from '../../../components/finance/TransactionForm';
import { ThemedText } from '../../../components/ThemedText';
import { Badge, type BadgeTone } from '../../../components/ui/Badge';
import { Banner } from '../../../components/ui/Banner';
import { Button } from '../../../components/ui/Button';
import { Row, RowList } from '../../../components/ui/RowList';
import { Screen } from '../../../components/ui/Screen';
import { correctionStatus, correctTransaction, fetchTransaction, type CorrectionStatus, type LedgerRow } from '../../../data/finance';
import { categoryLabel, combine, useAction, useCategories, usePlans, useWallets, type CycleView } from '../../../data/hooks';
import { newId } from '../../../data/ids';
import { KEYS, LEDGER_KEYS, useFinance, useResource } from '../../../data/store';
import { t } from '../../../i18n';
import { rateInputText } from '../../../lib/amount';
import { formatDayMonth, formatWeekdayDate } from '../../../lib/dates';
import { useTheme } from '../../../theme/ThemeProvider';

const STATUS_TONE: Record<CorrectionStatus, BadgeTone> = { active: 'ok', replacement: 'info', edited: 'neutral', deleted: 'neutral', reversal: 'neutral' };
/** Ters kayıtla silinebilen türler (grup kayıtları grup içinde düzeltilir). */
const DELETABLE = new Set(['expense', 'income', 'transfer', 'refund', 'opening_balance', 'adjustment']);

function Detail({ row, wallets, categories, plans }: { row: LedgerRow } & Pick<CycleView, 'wallets' | 'categories' | 'plans'>) {
  const { space } = useTheme();
  const router = useRouter();
  const { client } = useFinance();
  const action = useAction();
  const reversalId = useRef(newId()).current;
  const d = describeRow(row, wallets, categories);
  const status = correctionStatus(row);
  const effective = status === 'active' || status === 'replacement';
  const category = categories.find((c) => c.id === d.categoryId);
  const planName =
    (row.incomeSourceId && plans.incomes.find((p) => p.id === row.incomeSourceId)?.name) ||
    (row.commitmentId && plans.commitments.find((p) => p.id === row.commitmentId)?.name) ||
    null;

  const confirmDelete = () =>
    Alert.alert(t('tx.deleteTitle'), t('tx.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('tx.delete'),
        style: 'destructive',
        onPress: () => {
          void action
            .run('delete', () => correctTransaction(client, row.id, reversalId, null), [...LEDGER_KEYS, KEYS.plans])
            .then((ok) => ok && (router.canGoBack() ? router.back() : router.replace('/')));
        },
      },
    ]);

  return (
    <>
      <View style={{ gap: space[2] }}>
        <ThemedText variant="label" tone="secondary">
          {t(`tx.kind.${d.isCardPayment ? 'cardPayment' : row.kind}`)}
        </ThemedText>
        <ThemedText variant="title" accessibilityRole="header" testID="tx-title">
          {d.title}
        </ThemedText>
        <ThemedText variant="display" adjustsFontSizeToFit numberOfLines={1} testID="tx-amount">
          {d.amountText}
        </ThemedText>
        <Badge label={t(`tx.status.${status}`)} tone={STATUS_TONE[status]} testID="tx-status" />
      </View>

      {status === 'deleted' ? <Banner tone="info" message={t('tx.deleted')} testID="tx-deleted" /> : null}
      {status === 'edited' ? <Banner tone="info" message={t('tx.edited')} testID="tx-edited" /> : null}
      {status === 'reversal' ? <Banner tone="info" message={t('tx.reversalNote')} testID="tx-reversal" /> : null}
      {d.isCardPayment ? <Banner tone="info" message={t('tx.cardPaymentNote')} /> : null}

      <RowList>
        <Row label={t('tx.date')} value={formatWeekdayDate(row.occurredOn)} />
        <Row label={row.kind === 'transfer' ? `${t('tx.fromWallet')} → ${t('tx.toWallet')}` : t('tx.wallet')} value={d.walletLine} divider />
        {category ? <Row label={t('tx.category')} value={categoryLabel(category)} divider /> : null}
        {planName && row.plannedOn ? <Row label={t('tx.plan')} value={`${planName}, ${formatDayMonth(row.plannedOn)}`} divider testID="tx-plan" /> : null}
        {row.installmentCount && row.installmentFirstDue ? <Row label={t('add.installments')} value={t('installments.count', { n: row.installmentCount })} detail={t('tx.installmentFirst', { date: formatDayMonth(row.installmentFirstDue) })} divider testID="tx-installments" /> : null}
        {row.unplannedEssential ? <Row label={t('add.unplannedEssential')} value={t('common.yes')} divider /> : null}
        {row.fx ? (
          <Row
            label={t('tx.fx')}
            value={t('tx.fxValue', { base: row.fx.base, rate: rateInputText(row.fx.rate), quote: row.fx.quote })}
            detail={`${t('tx.fxSource', { when: formatDayMonth(row.fx.observedAt.slice(0, 10)) })}${row.fx.label ? `, ${row.fx.label}` : ''}`}
            divider
            testID="tx-fx"
          />
        ) : null}
        {row.description ? <Row label={t('tx.note')} value={row.description} divider /> : null}
      </RowList>

      {row.replacedBy ? <Button variant="secondary" label={t('tx.openCurrent')} onPress={() => router.replace(`/transaction/${row.replacedBy}`)} testID="tx-open-current" /> : null}
      {row.replacesId ? <Button variant="text" label={t('tx.openOriginal')} onPress={() => router.push(`/transaction/${row.replacesId}`)} testID="tx-open-original" /> : null}
      {row.reversesId ? <Button variant="text" label={t('tx.openOriginal')} onPress={() => router.replace(`/transaction/${row.reversesId}`)} testID="tx-open-reversed" /> : null}

      {action.error ? <Banner tone="bad" message={t(action.error === 'error.invalidData' ? 'tx.linked' : action.error)} testID="tx-error" /> : null}
      {effective && EDITABLE_KINDS.has(row.kind) ? (
        <Button label={t('tx.edit')} onPress={() => router.push({ pathname: '/add', params: { edit: row.id } })} disabled={action.busy !== null} testID="tx-edit" />
      ) : null}
      {effective && !EDITABLE_KINDS.has(row.kind) && DELETABLE.has(row.kind) ? <Banner tone="info" message={t('tx.notEditable')} /> : null}
      {effective && !DELETABLE.has(row.kind) ? <Banner tone="info" message={t(row.kind.startsWith('group_') ? 'tx.managedInGroup' : 'tx.managedInDebts')} testID="tx-managed" /> : null}
      {effective && DELETABLE.has(row.kind) ? (
        <Button variant="text" danger label={t('tx.delete')} onPress={confirmDelete} loading={action.busy === 'delete'} disabled={action.busy !== null} testID="tx-delete" />
      ) : null}
    </>
  );
}

/** Kayıt ayrıntısı: tarih, imzalı tutar, cüzdan, kategori, plan, kur kaynağı ve düzeltme durumu. */
export default function TransactionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const fetcher = useCallback((client: Parameters<typeof fetchTransaction>[0]) => fetchTransaction(client, id), [id]);
  const tx = useResource<LedgerRow | null>(`${KEYS.transaction}:${id}`, fetcher);
  const wallets = useWallets();
  const categories = useCategories();
  const plans = usePlans();
  const state = combine([tx, wallets, categories, plans]);
  return (
    <Screen withHeader testID="tx-screen">
      <Stack.Screen options={{ title: t('tx.title') }} />
      <Loadable state={state} testID="tx">
        {() =>
          tx.data && wallets.data && categories.data && plans.data ? (
            <Detail key={tx.data.id} row={tx.data} wallets={wallets.data} categories={categories.data} plans={plans.data} />
          ) : (
            <Banner tone="bad" message={t('tx.notFound')} testID="tx-not-found" />
          )
        }
      </Loadable>
    </Screen>
  );
}
