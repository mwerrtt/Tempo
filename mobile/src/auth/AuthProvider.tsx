import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import {
  completeOnboarding as rpcCompleteOnboarding,
  fetchAccount,
  updateCycle as writeCycle,
  updatePreferences as writePreferences,
  type Account,
  type CycleSettings,
  type Preferences,
} from '../data/account';
import type { MessageKey } from '../i18n';
import type { AuthStatus, ProfileState } from '../navigation/routeGroup';
import { errorMessageKey } from './errors';
import { normalizeEmail } from './validation';

/** Ekranlara Türkçe anahtarla ulaşan hata; sunucu mesajı gösterilmez. */
export class ActionError extends Error {
  constructor(
    readonly key: MessageKey,
    readonly cause?: unknown,
  ) {
    super(key);
    this.name = 'ActionError';
  }
}

export const toActionError = (error: unknown): ActionError =>
  error instanceof ActionError ? error : new ActionError(errorMessageKey(error), error);

export type SignUpResult = 'signedIn' | 'confirmEmail';

export interface AuthContextValue {
  client: SupabaseClient;
  status: AuthStatus;
  session: Session | null;
  account: Account | null;
  profileState: ProfileState;
  /** Kurtarma kodu doğrulandı, yeni parola henüz kaydedilmedi: kullanıcı kimlik ekranlarında kalır. */
  recoveryPending: boolean;
  signIn(email: string, password: string): Promise<void>;
  signUp(name: string, email: string, password: string): Promise<SignUpResult>;
  signOut(): Promise<void>;
  requestPasswordReset(email: string): Promise<void>;
  verifyRecoveryCode(email: string, code: string): Promise<void>;
  updatePassword(password: string): Promise<void>;
  cancelRecovery(): Promise<void>;
  reloadAccount(): Promise<void>;
  completeOnboarding(prefs: Preferences, cycle: CycleSettings): Promise<void>;
  updatePreferences(prefs: Preferences): Promise<void>;
  updateCycle(cycle: CycleSettings): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface LoadedAccount {
  userId: string;
  state: 'loading' | 'ready' | 'error';
  account: Account | null;
}

/** Supabase hata nesnesi döndürür; burada fırlatılan ActionError'a çevrilir. */
function check<T extends { error: unknown }>(result: T): T {
  if (result.error) throw toActionError(result.error);
  return result;
}

async function run<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    throw toActionError(error);
  }
}

export function AuthProvider({ client, children }: { client: SupabaseClient; children: ReactNode }) {
  const [initialized, setInitialized] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  // Hesap verisi kullanıcı kimliğiyle saklanır: oturum kapanınca ya da kullanıcı değişince
  // eski kullanıcının profili hiçbir karede görünmez (türetilmiş değer, efekt gerekmez).
  const [loaded, setLoaded] = useState<LoadedAccount | null>(null);
  const [recoveryPending, setRecoveryPending] = useState(false);
  const requestId = useRef(0);
  const userId = session?.user.id ?? null;
  const current = loaded && loaded.userId === userId ? loaded : null;
  const account = current?.account ?? null;
  const profileState: ProfileState = !userId ? 'idle' : (current?.state ?? 'loading');

  // Oturum olayları: ilk oturum (Keychain'den), giriş, çıkış, belirteç yenileme.
  useEffect(() => {
    const { data } = client.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setInitialized(true);
      // Çıkışta önceki kullanıcının profili bellekten silinir.
      if (!next) {
        requestId.current++;
        setLoaded(null);
      }
    });
    return () => data.subscription.unsubscribe();
  }, [client]);

  // Belirteç yenileme yalnızca uygulama öndeyken (Supabase React Native önerisi).
  useEffect(() => {
    if (AppState.currentState === 'active') client.auth.startAutoRefresh();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') client.auth.startAutoRefresh();
      else client.auth.stopAutoRefresh();
    });
    return () => {
      sub.remove();
      client.auth.stopAutoRefresh();
    };
  }, [client]);

  /**
   * Profili okur; yalnızca en son isteğin sonucu yazılır (yarış koşulu yok).
   * Sonuç `then` geri çağrısında yazılır: efekt gövdesinde eşzamanlı setState yok.
   */
  const fetchInto = useCallback(
    (id: string): Promise<void> => {
      const request = ++requestId.current;
      return fetchAccount(client, id).then(
        (next) => {
          if (request === requestId.current) setLoaded({ userId: id, state: 'ready', account: next });
        },
        () => {
          if (request === requestId.current) setLoaded((prev) => ({ userId: id, state: 'error', account: prev?.account ?? null }));
        },
      );
    },
    [client],
  );

  // Kullanıcı değişince profil ve dönem ayarı okunur. Bu kullanıcı için kayıt yokken
  // profileState zaten 'loading' türetilir; efekt yalnızca ağ isteğini başlatır.
  useEffect(() => {
    if (userId) void fetchInto(userId);
  }, [userId, fetchInto]);

  const patchAccount = useCallback((id: string, patch: (account: Account) => Account) => {
    setLoaded((prev) => (prev && prev.userId === id && prev.account ? { ...prev, account: patch(prev.account) } : prev));
  }, []);

  const signIn = useCallback(
    async (email: string, password: string) => {
      check(await run(() => client.auth.signInWithPassword({ email: normalizeEmail(email), password })));
    },
    [client],
  );

  const signUp = useCallback(
    async (name: string, email: string, password: string): Promise<SignUpResult> => {
      const { data } = check(
        await run(() =>
          client.auth.signUp({
            email: normalizeEmail(email),
            password,
            // handle_new_user tetikleyicisi profile.display_name'i buradan alır.
            options: { data: { display_name: name.trim() } },
          }),
        ),
      );
      // E-posta doğrulaması açık bir sunucuda (barındırılan proje) oturum dönmez.
      return data.session ? 'signedIn' : 'confirmEmail';
    },
    [client],
  );

  const signOut = useCallback(async () => {
    // Sunucu oturumu kapatamazsa (ağ yok) yerel oturum da korunur; kullanıcıya hata gösterilir (ADR-037).
    check(await run(() => client.auth.signOut()));
    setRecoveryPending(false);
  }, [client]);

  const requestPasswordReset = useCallback(
    async (email: string) => {
      check(await run(() => client.auth.resetPasswordForEmail(normalizeEmail(email))));
    },
    [client],
  );

  const verifyRecoveryCode = useCallback(
    async (email: string, code: string) => {
      // Doğrulama oturum açar; yeni parola kaydedilene kadar kullanıcı kimlik ekranlarında kalmalı.
      setRecoveryPending(true);
      try {
        check(await run(() => client.auth.verifyOtp({ email: normalizeEmail(email), token: code.trim(), type: 'recovery' })));
      } catch (error) {
        setRecoveryPending(false);
        throw error;
      }
    },
    [client],
  );

  const updatePassword = useCallback(
    async (password: string) => {
      check(await run(() => client.auth.updateUser({ password })));
      setRecoveryPending(false);
    },
    [client],
  );

  const cancelRecovery = useCallback(async () => {
    if (recoveryPending) await client.auth.signOut({ scope: 'local' }).catch(() => undefined);
    setRecoveryPending(false);
  }, [client, recoveryPending]);

  const reloadAccount = useCallback(async () => {
    if (!userId) return;
    setLoaded((prev) => ({ userId, state: 'loading', account: prev?.userId === userId ? prev.account : null }));
    await fetchInto(userId);
  }, [userId, fetchInto]);

  const requireUser = useCallback((): string => {
    if (!userId) throw new ActionError('error.sessionExpired');
    return userId;
  }, [userId]);

  const completeOnboarding = useCallback(
    async (prefs: Preferences, cycle: CycleSettings) => {
      const id = requireUser();
      await run(() => rpcCompleteOnboarding(client, prefs, cycle));
      const next = await run(() => fetchAccount(client, id));
      requestId.current++;
      setLoaded({ userId: id, state: 'ready', account: next });
    },
    [client, requireUser],
  );

  const updatePreferences = useCallback(
    async (prefs: Preferences) => {
      const id = requireUser();
      await run(() => writePreferences(client, id, prefs));
      patchAccount(id, (a) => ({ ...a, profile: { ...a.profile, ...prefs } }));
    },
    [client, requireUser, patchAccount],
  );

  const updateCycle = useCallback(
    async (cycle: CycleSettings) => {
      const id = requireUser();
      await run(() => writeCycle(client, id, cycle));
      patchAccount(id, (a) => ({ ...a, cycle }));
    },
    [client, requireUser, patchAccount],
  );

  const status: AuthStatus = !initialized ? 'loading' : session ? 'signedIn' : 'signedOut';

  const value = useMemo<AuthContextValue>(
    () => ({
      client,
      status,
      session,
      account,
      profileState,
      recoveryPending,
      signIn,
      signUp,
      signOut,
      requestPasswordReset,
      verifyRecoveryCode,
      updatePassword,
      cancelRecovery,
      reloadAccount,
      completeOnboarding,
      updatePreferences,
      updateCycle,
    }),
    [
      client, status, session, account, profileState, recoveryPending, signIn, signUp, signOut, requestPasswordReset,
      verifyRecoveryCode, updatePassword, cancelRecovery, reloadAccount, completeOnboarding, updatePreferences, updateCycle,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('AuthProvider eksik');
  return value;
}

/** Yalnızca onboarding tamamlanmış (app grubu) ekranlarda: profil ve dönem kesin vardır. */
export function useAccount(): Account {
  const { account } = useAuth();
  if (!account) throw new Error('Hesap yüklenmedi');
  return account;
}
