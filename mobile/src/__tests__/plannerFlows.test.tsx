import { resolve } from 'node:path';

import { formatMinor } from '@tempo/financial-engine';
import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor, within } from 'expo-router/testing-library';
import { Alert, Share, type AlertButton } from 'react-native';

import { createFakeSupabase, type FakeSupabase } from '../test-utils/fakeSupabase';

/**
 * Hedef, bütçe, borç, takvim, grup, taksit ve hesap akışları (mobil katman).
 * Sunucu bellek içi taklittir; aynı kurallar supabase/tests altında gerçek
 * Postgres'te doğrulanır. Sentetik veri, nötr kimlikler.
 */
let mockFake: FakeSupabase;
const mockToday = '2026-12-10';
jest.mock('../lib/supabase', () => ({
  get supabase() {
    return mockFake.client;
  },
}));
jest.mock('../config', () => ({
  supabaseConfig: { ok: true, config: { url: 'http://127.0.0.1:54321', publishableKey: 'sb_publishable_test', isLocal: true } },
}));
jest.mock('../lib/dates', () => ({ ...jest.requireActual('../lib/dates'), todayIn: () => mockToday }));
jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('node:crypto').randomUUID() }));
const mockStore = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: (k: string) => mockStore.get(k) ?? null, setItemSync: (k: string, v: string) => void mockStore.set(k, v) },
}));
jest.mock('expo-font', () => ({ useFonts: () => [true, null] }));
jest.mock('expo-localization', () => ({
  getLocales: () => [{ regionCode: 'TR', currencyCode: 'TRY', languageTag: 'tr-TR' }],
  getCalendars: () => [{ timeZone: 'Europe/Istanbul' }],
}));
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 'x',
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => {}),
  deleteItemAsync: jest.fn(async () => {}),
}));
const mockLock = { success: true, level: 2 };
jest.mock('expo-local-authentication', () => ({
  SecurityLevel: { NONE: 0 },
  getEnrolledLevelAsync: async () => mockLock.level,
  authenticateAsync: async () => ({ success: mockLock.success }),
}));
const mockScheduled: { identifier: string; content: { title: string; body: string } }[] = [];
jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DATE: 'date' },
  AndroidImportance: { DEFAULT: 5 },
  getPermissionsAsync: async () => ({ granted: true, canAskAgain: true }),
  requestPermissionsAsync: async () => ({ granted: true }),
  setNotificationChannelAsync: async () => {},
  cancelAllScheduledNotificationsAsync: async () => void mockScheduled.splice(0),
  scheduleNotificationAsync: async (n: (typeof mockScheduled)[number]) => void mockScheduled.push(n),
}));
const mockShared: { name: string; content: string }[] = [];
jest.mock('../lib/shareFile', () => ({
  ...jest.requireActual('../lib/shareFile'),
  shareTextFile: jest.fn(async (name: string, content: string) => void mockShared.push({ name, content })),
}));

beforeEach(() => {
  mockShared.splice(0);
  mockLock.success = true;
  mockLock.level = 2;
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons?: AlertButton[]) => buttons?.find((b) => b.style === 'destructive')?.onPress?.());
});
afterEach(() => jest.restoreAllMocks());

const APP_DIR = resolve(__dirname, '..', 'app');
const tl = (minor: number) => formatMinor(minor, 'TRY');
const type = (testID: string, text: string) => fireEvent.changeText(screen.getByTestId(testID), text);
const press = (testID: string) => fireEvent.press(screen.getByTestId(testID));
const text = (testID: string) => screen.getByTestId(testID).props.children;
const go = async (path: string, waitForId: string) => {
  await act(async () => router.push(path as never));
  return screen.findByTestId(waitForId);
};

/** 30.000 TL maaşı yatmış banka, birikim cüzdanı ve kredi kartı. */
function seeded() {
  const fake = createFakeSupabase({
    session: { access_token: 'erisim', refresh_token: 'yenileme', user: { id: 'me', email: 'me@example.test' } },
    profile: { onboarded_at: '2026-12-01T08:00:00Z' },
    budget: { payday: 1, payday_adjust: 'none' },
  });
  const f = fake.finance;
  f.rpc('create_wallet', { p_wallet: { id: 'w-bank', name: 'Banka', kind: 'bank', currency: 'TRY', is_spendable: true }, p_opening: null });
  f.rpc('create_wallet', { p_wallet: { id: 'w-save', name: 'Birikim', kind: 'savings', currency: 'TRY', is_spendable: false }, p_opening: null });
  f.rpc('create_wallet', { p_wallet: { id: 'w-card', name: 'Kart', kind: 'credit_card', currency: 'TRY', is_spendable: true, credit_limit: '5000000', statement_day: 20, payment_due_day: 30 }, p_opening: null });
  f.table('income_sources', 'insert', {
    id: 'p-salary', user_id: 'me', name: 'Maaş', amount: '3000000', currency: 'TRY', certainty: 'confirmed',
    recurrence: { freq: 'monthly', start: '2026-12-01', dayOfMonth: 1 }, wallet_id: 'w-bank', category_id: 'cat-salary',
  }, []);
  f.table('commitments', 'insert', {
    id: 'p-bill', user_id: 'me', name: 'İnternet', kind: 'bill', amount: '50000', currency: 'TRY', reminder_days_before: 1,
    recurrence: { freq: 'monthly', start: '2026-12-01', dayOfMonth: 20 }, wallet_id: 'w-bank', category_id: 'cat-rent',
  }, []);
  f.postTransaction(
    { id: 'tx-salary', kind: 'income', occurred_on: '2026-12-01', income_source_id: 'p-salary', planned_on: '2026-12-01' },
    [
      { account_type: 'wallet', wallet_id: 'w-bank', amount: '3000000', currency: 'TRY' },
      { account_type: 'category', category_id: 'cat-salary', amount: '-3000000', currency: 'TRY' },
    ],
    null,
  );
  return fake;
}
const start = async () => {
  mockFake = seeded();
  await renderRouter(APP_DIR, { initialUrl: '/' });
  await screen.findByTestId('today-hero');
  return mockFake.finance;
};

describe('hedefler', () => {
  it('hedef kur, transferle para ekle, geri al: bakiye ve ilerleme birlikte değişir', async () => {
    const f = await start();
    await go('/goals', 'goals-empty');
    await press('goals-empty-add');
    await screen.findByTestId('goal-form');
    await press('goal-form-save');
    expect(screen.getByTestId('goal-form-name-error')).toBeTruthy();
    await type('goal-form-name', 'Tatil');
    await type('goal-form-target', '10000');
    await type('goal-form-monthly', '2000');
    await press('goal-form-wallet-w-save');
    await press('goal-form-save');
    await waitFor(() => expect(f.state.goals).toHaveLength(1));
    const id = String(f.state.goals[0]!.id);

    await go(`/goals/${id}`, 'goal-summary');
    await type('goal-amount', '1500');
    await press('goal-other-wallet-w-bank');
    await press('goal-contribute-save');
    await waitFor(() => expect(f.balanceOf('w-save')).toBe(150_000n));
    expect(f.balanceOf('w-bank')).toBe(2_850_000n);
    await waitFor(() => expect(JSON.stringify(text('goal-saved'))).toContain(tl(150_000)));

    await press(`goal-contribution-${f.state.goal_contributions[0]!.id}`);
    await waitFor(() => expect(f.balanceOf('w-save')).toBe(0n));
    expect(f.balanceOf('w-bank')).toBe(3_000_000n);
  });
});

describe('harcama planı ve takvim', () => {
  it('kategori sınırı kaydedilir, aşım gösterilir, kaldırılır', async () => {
    const f = await start();
    f.postTransaction({ id: 'x1', kind: 'expense', occurred_on: '2026-12-08' }, [
      { account_type: 'wallet', wallet_id: 'w-bank', amount: '-30000', currency: 'TRY' },
      { account_type: 'category', category_id: 'cat-groceries', amount: '30000', currency: 'TRY' },
    ], null);
    await go('/budgets', 'budgets-plan');
    await press('budget-add-groceries');
    await screen.findByTestId('budget-form');
    await type('budget-form-amount', '200');
    await press('budget-form-save');
    const row = await screen.findByTestId('budget-cat-groceries');
    expect(f.state.category_budgets).toHaveLength(1);
    expect(row.props.accessibilityLabel).toContain(tl(20_000));
    await press('budget-cat-groceries');
    await press('budget-form-remove');
    await waitFor(() => expect(f.state.category_budgets).toHaveLength(0));
  });

  it('takvim: bekleyen fatura gününde görünür, kalan sabit gider motorla aynı, sonraki dönemde tahmin yok', async () => {
    await start();
    await go('/calendar', 'calendar-bills');
    expect(text('calendar-bills')).toBe(tl(50_000));
    await press('calendar-day-2026-12-20');
    expect(within(screen.getByTestId('calendar-selected')).getByText('İnternet')).toBeTruthy();
    expect(screen.getByTestId('calendar-selected-cash')).toBeTruthy();
    await press('calendar-month-next');
    await press('calendar-day-2027-01-20');
    expect(screen.getByTestId('calendar-next')).toBeTruthy();
    expect(screen.queryByTestId('calendar-selected-cash')).toBeNull();
  });
});

describe('borçlar', () => {
  it('verilen borç, kısmi tahsilat, fazla tahsilat engeli ve geri alma', async () => {
    const f = await start();
    await go('/debts', 'debts-empty');
    await press('debts-add');
    await screen.findByTestId('debt-form');
    await type('debt-form-person', 'Kişi A');
    await type('debt-form-amount', '1000');
    await press('debt-form-wallet-w-bank');
    await press('debt-form-save');
    await waitFor(() => expect(f.state.debts).toHaveLength(1));
    expect(f.balanceOf('w-bank')).toBe(2_900_000n);
    const id = String(f.state.debts[0]!.id);

    await go(`/debts/${id}`, 'debt-summary');
    expect(text('debt-outstanding')).toBe(tl(100_000));
    await type('debt-event-amount', '1500');
    await press('debt-event-save');
    expect(f.state.debt_events).toHaveLength(0);
    await type('debt-event-amount', '400');
    await press('debt-event-wallet-w-bank');
    await press('debt-event-save');
    await waitFor(() => expect(text('debt-outstanding')).toBe(tl(60_000)));
    expect(f.balanceOf('w-bank')).toBe(2_940_000n);
    await press(`debt-event-${f.state.debt_events[0]!.id}`);
    await waitFor(() => expect(text('debt-outstanding')).toBe(tl(100_000)));
    expect(f.balanceOf('w-bank')).toBe(2_900_000n);
  });
});

describe('gruplar', () => {
  it('grup kur, kişi ekle, eşit böl, deftere aktar, ödeş', async () => {
    const f = await start();
    await go('/groups', 'groups-empty');
    await press('groups-create');
    await screen.findByTestId('group-new-screen');
    await type('group-form-name', 'Ev');
    await type('group-form-display', 'Ben');
    await press('group-form-save');
    await screen.findByTestId('group-hero');
    const g = f.state.groups[0]!;
    const me = String(f.state.group_members[0]!.id);

    await press('group-open-members');
    await screen.findByTestId('group-members');
    await type('member-new-name', 'Üye 2');
    await press('member-add');
    await waitFor(() => expect(f.state.group_members).toHaveLength(2));
    const other = String(f.state.group_members[1]!.id);

    await go(`/groups/${g.id}/expense`, 'expense-form');
    await screen.findByTestId(`expense-member-${other}`);
    await type('expense-description', 'Market');
    await type('expense-amount', '100,01');
    await press('expense-save');
    await waitFor(() => expect(f.state.group_expenses).toHaveLength(1));
    const shares = (f.state.group_expenses[0]!.group_expense_shares as { amount: number }[]).map((s) => s.amount);
    expect(shares.reduce((a, b) => a + b, 0)).toBe(10_001);
    expect(shares).toEqual([5_001, 5_000]);

    const expenseId = String(f.state.group_expenses[0]!.id);
    await go(`/groups/${g.id}/view?expense=${expenseId}`, 'expense-booking');
    await press('booking-save');
    await screen.findByTestId('booking-done');
    // Ödenen tutar cüzdandan çıkar, yalnızca kendi payı harcama sayılır.
    expect(f.balanceOf('w-bank')).toBe(3_000_000n - 10_001n);
    const booked = f.state.transactions.find((x) => x.kind === 'group_share')!;
    expect(booked.entries.find((e) => e.account_type === 'category')!.amount).toBe('5001');

    await go(`/groups/${g.id}/settle?from=${other}&to=${me}&amount=2000`, 'settle-amount');
    // Parayı alan kendisi kaydederse ikinci bir onay istenmez.
    await press('settle-save');
    await waitFor(() => expect(f.state.group_settlements[0]?.status).toBe('confirmed'));

    // Karşı tarafın kaydettiği ödeme onay bekler.
    const sid = 'settle-by-other';
    f.rpc('record_settlement', { p_id: sid, p_group_id: g.id, p_from_member: other, p_to_member: me, p_amount: '3000', p_occurred_on: '2026-12-04', p_note: null });
    await go(`/groups/${g.id}`, 'group-refresh');
    await fireEvent.press(screen.getAllByTestId('group-refresh').at(-1)!);
    await screen.findAllByTestId(`settle-confirm-${sid}`);
    await fireEvent.press(screen.getAllByTestId(`settle-confirm-${sid}`).at(-1)!);
    await waitFor(() => expect(f.state.group_settlements[1]!.status).toBe('confirmed'));
    await waitFor(() => expect(screen.getAllByTestId('group-balance').at(-1)!.props.children).toBe(tl(0)));
  });

  it('elle bölüşümde toplam tutmazsa kaydedilmez', async () => {
    const f = await start();
    f.rpc('create_group', { p_name: 'Ev', p_kind: 'home', p_currency: 'TRY', p_display_name: 'Ben' });
    const g = String(f.state.groups[0]!.id);
    const me = String(f.state.group_members[0]!.id);
    await go(`/groups/${g}/expense`, 'expense-form');
    await type('expense-description', 'Fatura');
    await type('expense-amount', '100');
    await press('expense-split-exact');
    await type(`expense-value-${me}`, '99,99');
    await press('expense-save');
    expect(screen.getByTestId('expense-split-error')).toBeTruthy();
    expect(f.state.group_expenses).toHaveLength(0);
    await type(`expense-value-${me}`, '100');
    await press('expense-save');
    await waitFor(() => expect(f.state.group_expenses).toHaveLength(1));
  });

  it('davet: bozuk kod reddedilir, geçerli kod önce grubu gösterir, sonra katılır; paylaşılan bağlantı kodu içerir', async () => {
    const f = await start();
    await go('/groups/join', 'join-code');
    await type('join-code', 'merhaba');
    await press('join-check');
    expect(screen.getByTestId('join-error')).toBeTruthy();
    await type('join-code', `tempo://groups/join?token=${'cd'.repeat(32)}`);
    await press('join-check');
    await screen.findByTestId('join-preview');
    expect(f.state.groups).toHaveLength(0);
    await type('join-display', 'Ben');
    await press('join-accept');
    await screen.findByTestId('group-hero');

    f.state.group_members[0]!.role = 'owner';
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' } as never);
    await press('group-refresh');
    await press('group-open-members');
    await press(await screen.findByTestId('invite-share').then(() => 'invite-share'));
    await waitFor(() => expect(share).toHaveBeenCalled());
    expect((share.mock.calls[0]![0] as { message: string }).message).toContain('ab'.repeat(32));
  });
});

describe('kart taksiti ve geçmiş', () => {
  it('kartla 3 taksit: ilk vade ekstreden sonraki son ödeme günü, önizleme kayıttan sonraki Bugün ile aynı', async () => {
    const f = await start();
    await press('tab-quick-add');
    await screen.findByTestId('add');
    for (const d of '3000') await press(`add-keypad-${d}`);
    await press('add-category-groceries');
    await press('add-wallet-w-card');
    await press('add-installments-3');
    expect(String(text('add-installment-plan'))).toContain(tl(100_000));
    const preview = screen.getByTestId('add-impact-left').props.accessibilityLabel as string;
    await press('add-save');
    await screen.findByTestId('today-hero');
    const tx = f.state.transactions.find((x) => x.installment_count === 3)!;
    expect(tx.installment_first_due).toBe('2026-12-30');
    await waitFor(() => expect(preview.endsWith(String(text('today-left')))).toBe(true));
  });

  it('geçmişte cüzdan ve dönem süzgeci seçilir, kaldırılır', async () => {
    await start();
    await go('/history', 'history-pick-wallet');
    await press('history-pick-wallet');
    await press('history-wallet-sheet-option-w-save');
    await screen.findByTestId('history-empty');
    await press('history-clear-wallet');
    await waitFor(() => expect(screen.queryByTestId('history-empty')).toBeNull());
    await press('history-pick-period');
    await press('history-period-sheet-option-lastMonth');
    await screen.findByTestId('history-empty');
    await press('history-clear-period');
    await waitFor(() => expect(screen.queryByTestId('history-empty')).toBeNull());
  });
});

describe('güvenlik, hatırlatıcı ve veri', () => {
  it('kilit açılır; kimlik doğrulanamazsa açılmaz', async () => {
    await start();
    await go('/settings/security', 'lock-switch');
    mockLock.success = false;
    await fireEvent(screen.getByTestId('lock-switch'), 'valueChange', true);
    await screen.findByTestId('lock-error');
    expect(screen.getByTestId('lock-switch').props.value).toBe(false);
    mockLock.success = true;
    await fireEvent(screen.getByTestId('lock-switch'), 'valueChange', true);
    await waitFor(() => expect(screen.getByTestId('lock-switch').props.value).toBe(true));
    await fireEvent(screen.getByTestId('lock-switch'), 'valueChange', false);
    await waitFor(() => expect(screen.getByTestId('lock-switch').props.value).toBe(false));
  });

  it('hatırlatıcı açılınca fatura bildirimi kurulur, tutar yazmaz; kapanınca silinir', async () => {
    await start();
    await go('/settings/reminders', 'reminders-switch');
    await fireEvent(screen.getByTestId('reminders-switch'), 'valueChange', true);
    await waitFor(() => expect(mockScheduled.length).toBeGreaterThan(0));
    expect(mockScheduled.every((n) => n.content.title.includes('İnternet') && !/\d,\d{2}/.test(n.content.body))).toBe(true);
    await fireEvent(screen.getByTestId('reminders-switch'), 'valueChange', false);
    await waitFor(() => expect(mockScheduled).toHaveLength(0));
  });

  it('veri indirilir; hesap parola olmadan silinmez, parolayla silinir ve karşılama ekranına dönülür', async () => {
    const f = await start();
    await go('/settings/data', 'data-export');
    await press('data-export');
    await waitFor(() => expect(mockShared).toHaveLength(1));
    expect(JSON.parse(mockShared[0]!.content)).toMatchObject({ format: 'tempo-export-1' });
    await press('data-delete-open');
    await press('data-delete');
    expect(screen.getByTestId('data-error')).toBeTruthy();
    expect(f.state.accountDeleted).toBe(false);
    await type('data-password', 'yanlis-parola');
    await press('data-delete');
    await screen.findByText('E-posta ya da parola hatalı.');
    expect(f.state.accountDeleted).toBe(false);
    await type('data-password', 'dogru-parola');
    await press('data-delete');
    await waitFor(() => expect(f.state.accountDeleted).toBe(true));
    expect(await screen.findByTestId('welcome-screen')).toBeTruthy();
  });

  it('yasal metin oturum açıkken okunur ve eksik yayıncı bilgisi gizlenmez', async () => {
    await start();
    await go('/legal/privacy', 'legal-privacy');
    expect(screen.getByTestId('legal-incomplete')).toBeTruthy();
  });
});
