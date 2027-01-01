import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';

import { Loadable } from '../../components/finance/Loadable';
import { EDITABLE_KINDS, TransactionForm } from '../../components/finance/TransactionForm';
import { Banner } from '../../components/ui/Banner';
import { Screen } from '../../components/ui/Screen';
import { fetchTransaction, type DraftType, type LedgerRow } from '../../data/finance';
import { combine, useCycleView } from '../../data/hooks';
import { KEYS, useResource } from '../../data/store';
import { t } from '../../i18n';

const TYPES: readonly string[] = ['expense', 'income', 'transfer', 'refund'];

const isEditable = (row: LedgerRow) => EDITABLE_KINDS.has(row.kind) && !row.reversesId && !row.reversedBy;

/**
 * Hızlı ekleme (+) ve düzenleme. Parametreler: `edit` (düzenlenecek kayıt),
 * `plan` (karşılanacak plan oluşumu), `type`, `walletId`.
 */
export default function AddScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ edit?: string; plan?: string; type?: string; walletId?: string }>();
  const editId = params.edit ?? null;
  const cycle = useCycleView();
  const fetchOriginal = useCallback((client: Parameters<typeof fetchTransaction>[0]) => (editId ? fetchTransaction(client, editId) : Promise.resolve(null)), [editId]);
  const original = useResource<LedgerRow | null>(`${KEYS.transaction}:${editId ?? 'new'}`, fetchOriginal);
  const state = combine<[unknown, LedgerRow | null]>([cycle, original]);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  // Kaydetme önbelleği, ekran kapanmadan yeniler: asıl kayıt artık "düzeltilmiş" görünür ve
  // form kapanırken bir an "zaten düzeltildi" uyarısına dönüyordu (SE kalite turu, ADR-048).
  // Açılışta düzenlenebilir bulunan kayıt, bu ekran açık kaldıkça formda kalır; başka bir
  // cihazdan düzeltilmişse sunucu ikinci düzeltmeyi zaten reddeder. İşaret efektte değil,
  // React'in "önceki çizimden bilgi saklama" kalıbıyla çizim sırasında ve koşullu konur.
  const [openedId, setOpenedId] = useState<string | null>(null);
  const loaded = original.data ?? null;
  if (loaded && openedId === null && isEditable(loaded)) setOpenedId(loaded.id);

  return (
    <Screen withHeader testID="add-screen">
      <Stack.Screen options={{ title: editId ? t('add.editTitle') : t('add.title') }} />
      <Loadable state={state} testID="add">
        {() => {
          const view = cycle.view;
          if (!view) return <Banner tone="info" message={t('today.noCycle')} />;
          const row = original.data ?? null;
          if (editId && !row) return <Banner tone="bad" message={t('tx.notFound')} testID="add-not-found" />;
          if (row && !isEditable(row) && row.id !== openedId) {
            return <Banner tone="info" message={row.reversesId || row.reversedBy ? t('tx.alreadyCorrected') : t('tx.notEditable')} testID="add-not-editable" />;
          }
          const occurrence = params.plan ? (view.ctx.occurrences.find((o) => o.key === params.plan && o.settledBy === null) ?? null) : null;
          const type = TYPES.includes(params.type ?? '') ? (params.type as DraftType) : undefined;
          return (
            <TransactionForm
              key={row?.id ?? 'new'}
              view={view}
              original={row}
              occurrence={occurrence}
              preset={{ ...(type ? { type } : {}), ...(params.walletId ? { walletId: params.walletId } : {}) }}
              onDone={close}
            />
          );
        }}
      </Loadable>
    </Screen>
  );
}
