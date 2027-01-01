import { addDays, addMonthsClamped, type LocalDate, type TransactionKind } from '@tempo/financial-engine';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { useAccount } from '../../auth/AuthProvider';
import { Loadable } from '../../components/finance/Loadable';
import { TransactionRow } from '../../components/finance/TransactionRow';
import { ThemedText } from '../../components/ThemedText';
import { Banner } from '../../components/ui/Banner';
import { Button } from '../../components/ui/Button';
import { Chip, ChipGroup } from '../../components/ui/Chip';
import { PickerSheet } from '../../components/ui/PickerSheet';
import { RowList } from '../../components/ui/RowList';
import { Screen } from '../../components/ui/Screen';
import { SwitchRow } from '../../components/ui/SwitchRow';
import { TextField } from '../../components/ui/TextField';
import type { CycleSettings } from '../../data/account';
import { cycleRange } from '../../data/cycleInput';
import { correctionStatus, fetchTransactions, type Cursor, type LedgerRow, type TransactionFilter } from '../../data/finance';
import { categoryLabel, combine, useCategories, useWallets } from '../../data/hooks';
import { KEYS, useFinance, useResource } from '../../data/store';
import { t } from '../../i18n';
import { formatDayMonth, formatWeekdayDate, todayIn } from '../../lib/dates';
import { useTheme } from '../../theme/ThemeProvider';

const KIND_FILTERS: readonly { value: string; kinds: TransactionKind[] | null }[] = [
  { value: 'all', kinds: null },
  { value: 'expense', kinds: ['expense'] },
  { value: 'income', kinds: ['income'] },
  { value: 'transfer', kinds: ['transfer'] },
  { value: 'refund', kinds: ['refund'] },
  { value: 'debt', kinds: ['lend', 'borrow', 'repayment_in', 'repayment_out'] },
  { value: 'group', kinds: ['group_share', 'group_settlement'] },
];
const SEARCH_DELAY_MS = 300;

type PeriodId = 'thisCycle' | 'lastCycle' | 'thisMonth' | 'lastMonth' | 'thisYear';
/** Hazır dönemler; `to` günü dahildir. */
function historyPeriods(today: LocalDate, cycle: CycleSettings | null): { id: PeriodId; range: { from: LocalDate; to: LocalDate } }[] {
  const inclusive = (c: { start: LocalDate; end: LocalDate }) => ({ from: c.start, to: addDays(c.end, -1) });
  const month = addMonthsClamped(today, 0, 1);
  const list: { id: PeriodId; range: { from: LocalDate; to: LocalDate } }[] = [];
  if (cycle) {
    const current = cycleRange(cycle, today).cycle;
    list.push({ id: 'thisCycle', range: inclusive(current) }, { id: 'lastCycle', range: inclusive(cycleRange(cycle, addDays(current.start, -1)).cycle) });
  }
  list.push(
    { id: 'thisMonth', range: inclusive({ start: month, end: addMonthsClamped(month, 1) }) },
    { id: 'lastMonth', range: inclusive({ start: addMonthsClamped(month, -1), end: month }) },
    { id: 'thisYear', range: { from: `${today.slice(0, 4)}-01-01`, to: `${today.slice(0, 4)}-12-31` } },
  );
  return list;
}

/**
 * Geçmiş: tarihe göre gruplu, imzalı tutarlar; arama (not ve kategori adı),
 * tür süzgeci, cüzdan/kategori/dönem parametreleri ve (tarih, oluşturulma,
 * kimlik) imleciyle kararlı sayfalama. Düzeltme izleri (ters kayıt, silinen ve
 * düzenlenen asıllar) varsayılan olarak gizlidir, istenince gösterilir.
 */
export default function History() {
  const { space } = useTheme();
  const router = useRouter();
  const { client } = useFinance();
  const params = useLocalSearchParams<{ walletId?: string; categoryId?: string; from?: string; to?: string; kind?: string }>();
  const wallets = useWallets();
  const categories = useCategories();

  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [kind, setKind] = useState(KIND_FILTERS.some((k) => k.value === params.kind) ? params.kind! : 'all');
  const [walletId, setWalletId] = useState(params.walletId ?? null);
  const [categoryId, setCategoryId] = useState(params.categoryId ?? null);
  const [period, setPeriod] = useState<{ from: LocalDate; to: LocalDate } | null>(params.from && params.to ? { from: params.from as LocalDate, to: params.to as LocalDate } : null);
  const [sheet, setSheet] = useState<'wallet' | 'category' | 'period' | null>(null);
  const { profile, cycle } = useAccount();
  const periods = historyPeriods(todayIn(profile.timezone), cycle);
  const [showCorrections, setShowCorrections] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => setSearch(query.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(id);
  }, [query]);

  // Sistem kategorilerinin adı sunucuda yok (ADR-023): yerel adı aramayla eşleşenlerin kimlikleri gönderilir.
  const searchCategoryIds = useMemo(() => {
    if (!search || !categories.data) return [];
    const q = search.toLocaleLowerCase('tr');
    return categories.data.filter((c) => categoryLabel(c).toLocaleLowerCase('tr').includes(q)).map((c) => c.id);
  }, [search, categories.data]);

  const filter: TransactionFilter = useMemo(
    () => ({
      ...(period ? { from: period.from, to: period.to } : {}),
      ...(KIND_FILTERS.find((k) => k.value === kind)?.kinds ? { kinds: KIND_FILTERS.find((k) => k.value === kind)!.kinds! } : {}),
      ...(walletId ? { walletId } : {}),
      ...(categoryId ? { categoryId } : {}),
      ...(search ? { search, searchCategoryIds } : {}),
    }),
    [period, kind, walletId, categoryId, search, searchCategoryIds],
  );
  const key = `${KEYS.history}:${JSON.stringify(filter)}`;
  const fetchFirst = useCallback((c: Parameters<typeof fetchTransactions>[0]) => fetchTransactions(c, filter, null), [filter]);
  const first = useResource(key, fetchFirst);
  const state = combine([first, wallets, categories]);

  // Sonraki sayfalar yerel tutulur; ilk sayfa yenilenince (yazma, süzgeç) sıfırlanır.
  const [more, setMore] = useState<{ base: unknown; rows: LedgerRow[]; next: Cursor | null; failed: boolean }>({ base: null, rows: [], next: null, failed: false });
  const extra = more.base === first.data ? more : { base: first.data, rows: [], next: first.data?.next ?? null, failed: false };
  const [loadingMore, setLoadingMore] = useState(false);
  const loadMore = async () => {
    if (!extra.next || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await fetchTransactions(client, filter, extra.next);
      setMore({ base: first.data, rows: [...extra.rows, ...page.rows], next: page.next, failed: false });
    } catch {
      setMore({ ...extra, failed: true });
    } finally {
      setLoadingMore(false);
    }
  };

  const walletName = wallets.data?.find((w) => w.id === walletId)?.name;
  const categoryName = categories.data?.find((c) => c.id === categoryId);

  return (
    <Screen withHeader testID="history-screen">
      <Stack.Screen options={{ title: t('history.title') }} />
      <TextField label={t('history.search')} value={query} onChangeText={setQuery} returnKeyType="search" autoCorrect={false} testID="history-search" />
      <ChipGroup label={t('history.filter.kind')}>
        {KIND_FILTERS.map((k) => (
          <Chip
            key={k.value}
            label={k.value === 'all' || k.value === 'debt' || k.value === 'group' ? t(`history.filter.${k.value}`) : t(`add.type.${k.value as 'expense'}`)}
            selected={kind === k.value}
            onPress={() => setKind(k.value)}
            testID={`history-kind-${k.value}`}
          />
        ))}
      </ChipGroup>
      <ChipGroup label={t('history.filter.more')} role="none">
        <Chip
          label={walletId ? `${t('history.filter.wallet', { name: walletName ?? '—' })} ✕` : t('tx.wallet')}
          hint={walletId ? t('history.filter.clearWallet') : t('history.filter.pickWallet')}
          selected={walletId !== null}
          onPress={() => (walletId ? setWalletId(null) : setSheet('wallet'))}
          role="checkbox"
          testID={walletId ? 'history-clear-wallet' : 'history-pick-wallet'}
        />
        <Chip
          label={categoryId ? `${t('history.filter.category', { name: categoryLabel(categoryName) })} ✕` : t('tx.category')}
          hint={categoryId ? t('history.filter.clearCategory') : t('history.filter.pickCategory')}
          selected={categoryId !== null}
          onPress={() => (categoryId ? setCategoryId(null) : setSheet('category'))}
          role="checkbox"
          testID={categoryId ? 'history-clear-category' : 'history-pick-category'}
        />
        <Chip
          label={period ? `${t('history.filter.period', { range: `${formatDayMonth(period.from)} – ${formatDayMonth(period.to)}` })} ✕` : t('history.filter.periodTitle')}
          hint={period ? t('history.filter.clearPeriod') : t('history.filter.pickPeriod')}
          selected={period !== null}
          onPress={() => (period ? setPeriod(null) : setSheet('period'))}
          role="checkbox"
          testID={period ? 'history-clear-period' : 'history-pick-period'}
        />
      </ChipGroup>
      <RowList>
        <SwitchRow label={t('history.showCorrections')} value={showCorrections} onChange={setShowCorrections} testID="history-corrections" />
      </RowList>

      <Loadable state={state} testID="history">
        {() => {
          const all = [...(first.data?.rows ?? []), ...extra.rows];
          const visible = showCorrections ? all : all.filter((r) => ['active', 'replacement'].includes(correctionStatus(r)));
          const groups: { date: string; rows: LedgerRow[] }[] = [];
          for (const r of visible) {
            const last = groups[groups.length - 1];
            if (last && last.date === r.occurredOn) last.rows.push(r);
            else groups.push({ date: r.occurredOn, rows: [r] });
          }
          return (
            <View style={{ gap: space[5] }}>
              {visible.length === 0 ? (
                <ThemedText tone="secondary" testID="history-empty">
                  {t('history.empty')}
                </ThemedText>
              ) : null}
              {groups.map((g) => (
                <View key={g.date} style={{ gap: space[2] }}>
                  <ThemedText variant="label" tone="secondary" accessibilityRole="header">
                    {formatWeekdayDate(g.date)}
                  </ThemedText>
                  <RowList>
                    {g.rows.map((r, i) => (
                      <TransactionRow
                        key={r.id}
                        row={r}
                        wallets={wallets.data ?? []}
                        categories={categories.data ?? []}
                        divider={i > 0}
                        showDate={false}
                        onPress={() => router.push(`/transaction/${r.id}`)}
                      />
                    ))}
                  </RowList>
                </View>
              ))}
              {extra.failed ? <Banner tone="bad" message={t('history.loadMoreFailed')} testID="history-more-failed" /> : null}
              {extra.next ? (
                <Button variant="secondary" label={t('history.loadMore')} onPress={() => void loadMore()} loading={loadingMore} testID="history-more" />
              ) : all.length > 0 ? (
                <ThemedText variant="caption" tone="secondary" testID="history-end">
                  {t('history.end')}
                </ThemedText>
              ) : null}
            </View>
          );
        }}
      </Loadable>
      <PickerSheet
        visible={sheet === 'wallet'}
        title={t('tx.wallet')}
        options={(wallets.data ?? []).map((w) => ({ value: w.id, label: w.name }))}
        selected={walletId ?? ''}
        onSelect={setWalletId}
        onClose={() => setSheet(null)}
        testID="history-wallet-sheet"
      />
      <PickerSheet
        visible={sheet === 'category'}
        title={t('tx.category')}
        options={(categories.data ?? []).map((c) => ({ value: c.id, label: categoryLabel(c) }))}
        selected={categoryId ?? ''}
        onSelect={setCategoryId}
        onClose={() => setSheet(null)}
        searchable
        testID="history-category-sheet"
      />
      <PickerSheet
        visible={sheet === 'period'}
        title={t('history.filter.periodTitle')}
        options={periods.map((p) => ({ value: p.id, label: t(`history.period.${p.id}`) }))}
        selected={'' as PeriodId}
        onSelect={(id) => setPeriod(periods.find((p) => p.id === id)!.range)}
        onClose={() => setSheet(null)}
        testID="history-period-sheet"
      />
    </Screen>
  );
}
