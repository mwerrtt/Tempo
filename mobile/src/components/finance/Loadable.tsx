import type { ReactNode } from 'react';

import { t } from '../../i18n';
import { Banner } from '../ui/Banner';
import { Button } from '../ui/Button';
import { ErrorView, LoadingView } from '../ui/States';

interface LoadState {
  status: 'loading' | 'ready' | 'error';
  error: unknown;
  refresh(): Promise<void>;
}

/**
 * Sunucu verisine bağlı ekran gövdesi: yükleniyor, hata (yeniden dene) ve hazır.
 * Yenileme hatasında son veri gösterilmeye devam eder ve üstte uyarı çıkar.
 */
export function Loadable({ state, children, testID }: { state: LoadState; children: () => ReactNode; testID?: string }) {
  if (state.status === 'loading') return <LoadingView label={t('common.loading')} testID={testID ? `${testID}-loading` : undefined} />;
  if (state.status === 'error') {
    return (
      <ErrorView title={t('error.loadFailed.title')} body={t('error.loadFailed.body')} testID={testID ? `${testID}-error` : undefined}>
        <Button label={t('common.retry')} onPress={() => void state.refresh()} testID={testID ? `${testID}-retry` : undefined} />
      </ErrorView>
    );
  }
  return (
    <>
      {state.error ? <Banner tone="warn" message={t('error.refreshFailed')} testID={testID ? `${testID}-stale` : undefined} /> : null}
      {children()}
    </>
  );
}
