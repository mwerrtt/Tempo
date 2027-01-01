import type { SupabaseClient } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useSyncExternalStore, type ReactNode } from 'react';

/**
 * Küçük, tipli sunucu durumu katmanı (ADR-042). TanStack Query gibi bir
 * bağımlılık yerine yalnızca gereken üç davranış:
 *
 * - **Kullanıcıya özel önbellek:** önbellek nesnesi oturumdaki kullanıcıya
 *   bağlıdır; `FinanceProvider` kullanıcı kimliğiyle anahtarlanır, kullanıcı
 *   değişince eski önbellek atılır ve uçuştaki yanıtlar yazılmaz.
 * - **Bayat yanıt koruması:** her kaynak için yalnızca en son isteğin sonucu
 *   yazılır (sıra numarası).
 * - **Geçersiz kılma:** bir yazmadan sonra ilgili anahtar önekleri yenilenir;
 *   önceki veri yenilenirken görünür kalır (`refreshing`).
 */
export type ResourceStatus = 'loading' | 'ready' | 'error';

export interface ResourceState<T> {
  status: ResourceStatus;
  data: T | undefined;
  error: unknown;
  refreshing: boolean;
}

type Fetcher<T> = (client: SupabaseClient) => Promise<T>;

interface Entry {
  state: ResourceState<unknown>;
  fetcher: Fetcher<unknown>;
  request: number;
  stale: boolean;
  listeners: Set<() => void>;
}

const INITIAL: ResourceState<never> = { status: 'loading', data: undefined, error: null, refreshing: false };

export class ResourceCache {
  private entries = new Map<string, Entry>();
  private disposed = false;

  constructor(
    readonly client: SupabaseClient,
    readonly userId: string,
  ) {}

  private entry(key: string, fetcher: Fetcher<unknown>): Entry {
    let e = this.entries.get(key);
    if (!e) {
      e = { state: INITIAL, fetcher, request: 0, stale: true, listeners: new Set() };
      this.entries.set(key, e);
    } else {
      e.fetcher = fetcher;
    }
    return e;
  }

  private set(e: Entry, next: ResourceState<unknown>) {
    e.state = next;
    for (const l of e.listeners) l();
  }

  read<T>(key: string, fetcher: Fetcher<T>): ResourceState<T> {
    return this.entry(key, fetcher as Fetcher<unknown>).state as ResourceState<T>;
  }

  subscribe(key: string, fetcher: Fetcher<unknown>, listener: () => void): () => void {
    const e = this.entry(key, fetcher);
    e.listeners.add(listener);
    if (e.stale) void this.load(key);
    return () => e.listeners.delete(listener);
  }

  /** Kaynağı yeniden okur; yalnızca en son isteğin sonucu yazılır. */
  async load(key: string): Promise<void> {
    const e = this.entries.get(key);
    if (!e || this.disposed) return;
    const request = ++e.request;
    e.stale = false;
    const hasData = e.state.data !== undefined;
    this.set(e, hasData ? { ...e.state, refreshing: true } : { ...INITIAL });
    try {
      const data = await e.fetcher(this.client);
      if (this.disposed || request !== e.request) return;
      this.set(e, { status: 'ready', data, error: null, refreshing: false });
    } catch (error) {
      if (this.disposed || request !== e.request) return;
      // Önceki veri varsa korunur; hata ayrıca bildirilir.
      this.set(e, { status: hasData ? 'ready' : 'error', data: e.state.data, error, refreshing: false });
    }
  }

  /** Önekle eşleşen kaynakları bayat işaretler; izlenenleri hemen yeniler. */
  invalidate(prefixes: readonly string[]): Promise<void> {
    const jobs: Promise<void>[] = [];
    for (const [key, e] of this.entries) {
      if (!prefixes.some((p) => key === p || key.startsWith(`${p}:`))) continue;
      e.stale = true;
      if (e.listeners.size > 0) jobs.push(this.load(key));
    }
    return Promise.all(jobs).then(() => undefined);
  }

  dispose() {
    this.disposed = true;
    this.entries.clear();
  }
}

interface FinanceContextValue {
  cache: ResourceCache;
  client: SupabaseClient;
  userId: string;
  invalidate(prefixes: readonly string[]): Promise<void>;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

/** Kullanıcı başına bir örnek: çağıran `key={userId}` verir; kullanıcı değişince her şey yeniden kurulur. */
export function FinanceProvider({ client, userId, children }: { client: SupabaseClient; userId: string; children: ReactNode }) {
  const cache = useMemo(() => new ResourceCache(client, userId), [client, userId]);
  useEffect(() => () => cache.dispose(), [cache]);
  const value = useMemo<FinanceContextValue>(
    () => ({ cache, client, userId, invalidate: (prefixes) => cache.invalidate(prefixes) }),
    [cache, client, userId],
  );
  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}

export function useFinance(): FinanceContextValue {
  const value = useContext(FinanceContext);
  if (!value) throw new Error('FinanceProvider eksik');
  return value;
}

/**
 * Anahtarlı kaynak. Anahtar parametreleri içermelidir (ör. `history:{"kinds":["expense"]}`);
 * getirici yalnızca istemciyi alır, kullanıcı kimliği RLS'ten gelir.
 */
export function useResource<T>(key: string, fetcher: Fetcher<T>): ResourceState<T> & { refresh(): Promise<void> } {
  const { cache } = useFinance();
  // Getirici satır içi yazılabilir; kimliği değişince yeniden abone olunmaz, en sonuncusu kullanılır.
  const latest = useRef(fetcher);
  useLayoutEffect(() => {
    latest.current = fetcher;
  });
  const stable = useCallback((c: SupabaseClient) => latest.current(c) as Promise<unknown>, []);
  const subscribe = useCallback((listener: () => void) => cache.subscribe(key, stable, listener), [cache, key, stable]);
  const getSnapshot = useCallback(() => cache.read(key, stable) as ResourceState<T>, [cache, key, stable]);
  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const refresh = useCallback(() => cache.load(key), [cache, key]);
  return { ...state, refresh };
}

/** Yazmalardan sonra yenilenecek kaynak önekleri. */
export const KEYS = {
  wallets: 'wallets',
  categories: 'categories',
  plans: 'plans',
  ledger: 'ledger',
  history: 'history',
  totals: 'totals',
  transaction: 'tx',
  goals: 'goals',
  limits: 'limits',
  debts: 'debts',
  installments: 'installments',
  groups: 'groups',
  group: 'group',
} as const;

/** Defteri değiştiren her yazmadan sonra. */
export const LEDGER_KEYS = [KEYS.wallets, KEYS.ledger, KEYS.history, KEYS.totals, KEYS.transaction, KEYS.installments] as const;
