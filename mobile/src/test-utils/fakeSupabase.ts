import type { SupabaseClient } from '@supabase/supabase-js';

import { createFakeFinance } from './fakeFinance';

/**
 * Testler için bellek içi Supabase istemcisi: yalnızca uygulamanın kullandığı
 * Auth ve PostgREST çağrılarını taklit eder. Sentetik veri ve nötr kimlikler
 * (`me`) kullanılır (CLAUDE.md). Gerçek sunucu davranışı HTTP testleriyle
 * (supabase/tests/http.test.ts) ayrıca doğrulanır.
 */
type AuthEvent = 'INITIAL_SESSION' | 'SIGNED_IN' | 'SIGNED_OUT' | 'PASSWORD_RECOVERY' | 'USER_UPDATED';
type Listener = (event: AuthEvent, session: FakeSession | null) => void;

export interface FakeSession {
  access_token: string;
  refresh_token: string;
  user: { id: string; email: string };
}

interface ProfileRow {
  id: string;
  display_name: string | null;
  locale: string;
  region: string;
  timezone: string;
  default_currency: string;
  onboarded_at: string | null;
}

interface BudgetRow {
  cycle_type: 'monthly';
  payday: number;
  payday_adjust: string;
}

const authError = (code: string, status: number) => ({ name: 'AuthApiError', code, status, message: code });
const pgError = (code: string) => ({ code, message: code, details: null, hint: null });

export interface FakeOptions {
  session?: FakeSession | null;
  profile?: Partial<ProfileRow>;
  budget?: Partial<BudgetRow>;
  password?: string;
  recoveryCode?: string;
}

export function createFakeSupabase(options: FakeOptions = {}) {
  const email = 'me@example.test';
  let password = options.password ?? 'dogru-parola';
  const recoveryCode = options.recoveryCode ?? '123456';
  let session: FakeSession | null = options.session ?? null;
  let userExists = Boolean(options.session) || Boolean(options.profile);
  const listeners = new Set<Listener>();
  const finance = createFakeFinance();
  const state = {
    profile: {
      id: 'me',
      display_name: 'Deniz',
      locale: 'tr-TR',
      region: 'TR',
      timezone: 'Europe/Istanbul',
      default_currency: 'TRY',
      onboarded_at: null,
      ...options.profile,
    } as ProfileRow,
    budget: { cycle_type: 'monthly', payday: 1, payday_adjust: 'none', ...options.budget } as BudgetRow,
    currencies: ['EUR', 'GBP', 'TRY', 'USD'],
    failProfileReads: 0,
    failSignOut: false,
    rpcCalls: [] as { name: string; args: Record<string, unknown> }[],
  };

  const makeSession = (): FakeSession => ({ access_token: 'erisim', refresh_token: 'yenileme', user: { id: 'me', email } });
  const emit = (event: AuthEvent, next: FakeSession | null) => {
    session = next;
    for (const l of listeners) l(event, next);
  };
  const ok = <T>(data: T) => ({ data, error: null });
  const fail = (error: unknown) => ({ data: null, error });

  const auth = {
    onAuthStateChange: jest.fn((cb: Listener) => {
      listeners.add(cb);
      queueMicrotask(() => cb('INITIAL_SESSION', session));
      return { data: { subscription: { unsubscribe: () => listeners.delete(cb) } } };
    }),
    startAutoRefresh: jest.fn(async () => {}),
    stopAutoRefresh: jest.fn(async () => {}),
    signInWithPassword: jest.fn(async (args: { email: string; password: string }) => {
      if (!userExists || args.email !== email || args.password !== password) {
        return { data: { user: null, session: null }, error: authError('invalid_credentials', 400) };
      }
      const next = makeSession();
      emit('SIGNED_IN', next);
      return ok({ user: next.user, session: next });
    }),
    signUp: jest.fn(async (args: { email: string; password: string; options?: { data?: { display_name?: string } } }) => {
      if (userExists) return { data: { user: null, session: null }, error: authError('user_already_exists', 422) };
      if (args.password.length < 8) return { data: { user: null, session: null }, error: authError('weak_password', 422) };
      userExists = true;
      password = args.password;
      state.profile.display_name = args.options?.data?.display_name ?? null;
      const next = makeSession();
      emit('SIGNED_IN', next);
      return ok({ user: next.user, session: next });
    }),
    signOut: jest.fn(async () => {
      if (state.failSignOut) return { error: { name: 'AuthRetryableFetchError', message: 'Network request failed', status: 0 } };
      emit('SIGNED_OUT', null);
      return { error: null };
    }),
    resetPasswordForEmail: jest.fn(async () => ok({})),
    verifyOtp: jest.fn(async (args: { email: string; token: string; type: string }) => {
      if (args.type !== 'recovery' || args.email !== email || args.token !== recoveryCode) {
        return { data: { user: null, session: null }, error: authError('otp_expired', 403) };
      }
      const next = makeSession();
      emit('PASSWORD_RECOVERY', next);
      return ok({ user: next.user, session: next });
    }),
    updateUser: jest.fn(async (args: { password?: string }) => {
      if (!session) return { data: { user: null }, error: { name: 'AuthSessionMissingError', message: 'no session', status: 400 } };
      if (args.password && args.password === password) return { data: { user: null }, error: authError('same_password', 422) };
      if (args.password) password = args.password;
      emit('USER_UPDATED', session);
      return ok({ user: session.user });
    }),
  };

  function from(table: string) {
    let op: 'select' | 'update' | 'insert' | 'upsert' | 'delete' = 'select';
    let values: Record<string, unknown> = {};
    const filters: [string, unknown][] = [];
    const run = (mode: 'single' | 'maybe' | 'many') => {
      if (!session) return fail(pgError('PGRST301'));
      if (table === 'profiles') {
        if (op === 'update') {
          Object.assign(state.profile, values);
          return ok(null);
        }
        if (state.failProfileReads > 0) {
          state.failProfileReads--;
          return fail({ message: 'Network request failed' });
        }
        return ok(mode === 'many' ? [state.profile] : { ...state.profile });
      }
      if (table === 'budget_settings') {
        if (op === 'update') {
          Object.assign(state.budget, values);
          return ok(null);
        }
        return ok(mode === 'many' ? [state.budget] : { ...state.budget });
      }
      if (table === 'currencies') return ok(state.currencies.map((code) => ({ code })));
      const result = finance.table(table, op, values, filters);
      if (result && mode !== 'many' && Array.isArray(result.data)) return ok(result.data[0] ?? null);
      if (result) return result;
      return fail(pgError('42P01'));
    };
    const builder = {
      select: () => builder,
      update: (v: Record<string, unknown>) => {
        op = 'update';
        values = v;
        return builder;
      },
      insert: (v: Record<string, unknown>) => {
        op = 'insert';
        values = v;
        return builder;
      },
      upsert: (v: Record<string, unknown>) => {
        op = 'upsert';
        values = v;
        return builder;
      },
      delete: () => {
        op = 'delete';
        return builder;
      },
      limit: () => builder,
      eq: (k: string, v: unknown) => {
        filters.push([k, v]);
        return builder;
      },
      is: (k: string, v: unknown) => {
        filters.push([k, v]);
        return builder;
      },
      order: () => builder,
      single: async () => run('single'),
      maybeSingle: async () => run('maybe'),
      then: (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) => Promise.resolve(run('many')).then(resolve, reject),
    };
    return builder;
  }

  const rpc = jest.fn(async (name: string, args: Record<string, unknown>) => {
    state.rpcCalls.push({ name, args });
    if (!session) return fail(pgError('42501'));
    const financeResult = finance.rpc(name, args);
    if (financeResult) return financeResult;
    if (name !== 'complete_onboarding') return fail(pgError('42883'));
    if (args.p_timezone === 'Mars/Olympus') return fail(pgError('22023'));
    Object.assign(state.profile, {
      locale: args.p_locale,
      region: args.p_region,
      timezone: args.p_timezone,
      default_currency: args.p_currency,
      onboarded_at: state.profile.onboarded_at ?? '2026-12-04T09:00:00Z',
    });
    Object.assign(state.budget, { cycle_type: 'monthly', payday: args.p_payday, payday_adjust: args.p_payday_adjust });
    return ok(state.profile.onboarded_at);
  });

  const client = { auth, from: jest.fn(from), rpc } as unknown as SupabaseClient;
  return { client, auth, rpc, state, finance, emit, email, makeSession };
}

export type FakeSupabase = ReturnType<typeof createFakeSupabase>;
