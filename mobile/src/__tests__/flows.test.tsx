import { resolve } from 'node:path';

import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Alert } from 'react-native';

import { LEGAL_VERSIONS } from '../legal/documents';
import { createFakeSupabase, type FakeSupabase } from '../test-utils/fakeSupabase';

let mockFake: FakeSupabase;
jest.mock('../lib/supabase', () => ({
  get supabase() {
    return mockFake.client;
  },
}));
jest.mock('../config', () => ({
  supabaseConfig: { ok: true, config: { url: 'http://127.0.0.1:54321', publishableKey: 'sb_publishable_test', isLocal: true } },
}));
jest.mock('expo-sqlite/kv-store', () => ({ __esModule: true, default: { getItemSync: () => null, setItemSync: () => {} } }));
jest.mock('expo-font', () => ({ useFonts: () => [true, null] }));
jest.mock('expo-localization', () => ({
  getLocales: () => [{ regionCode: 'TR', currencyCode: 'TRY', languageTag: 'tr-TR' }],
  getCalendars: () => [{ timeZone: 'Europe/Istanbul' }],
}));
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
// Keychain benzetimi: uygulama yeniden açıldığında (yeni render) içerik korunur.
const mockKeychain = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 'afterFirstUnlockThisDeviceOnly',
  getItemAsync: jest.fn(async (k: string) => mockKeychain.get(k) ?? null),
  setItemAsync: jest.fn(async (k: string, v: string) => void mockKeychain.set(k, v)),
  deleteItemAsync: jest.fn(async (k: string) => void mockKeychain.delete(k)),
}));
beforeEach(() => mockKeychain.clear());

const APP_DIR = resolve(__dirname, '..', 'app');
const start = (fake: FakeSupabase, initialUrl = '/') => {
  mockFake = fake;
  return renderRouter(APP_DIR, { initialUrl });
};
const type = (testID: string, text: string) => fireEvent.changeText(screen.getByTestId(testID), text);
const press = (testID: string) => fireEvent.press(screen.getByTestId(testID));
const onboarded = { onboarded_at: '2026-12-01T08:00:00Z' };
const signedIn = () => ({ access_token: 'erisim', refresh_token: 'yenileme', user: { id: 'me', email: 'me@example.test' } });

describe('korumalı rotalar ve kimlik akışları', () => {
  it('oturum yokken karşılama açılır; uygulama rotası korumalıdır', async () => {
    await start(createFakeSupabase());
    expect(await screen.findByTestId('welcome-screen')).toBeTruthy();
    expect(screen.queryByTestId('today-screen')).toBeNull();
  });

  it('karşılama: logo yeri ölçülünce çizilir, marka adı ve slogan yazılır', async () => {
    await start(createFakeSupabase());
    await fireEvent(await screen.findByTestId('welcome-mark'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 402, height: 470 } } });
    expect(screen.getByTestId('swinging-mark', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Tempo' })).toBeTruthy();
    expect(screen.getByText('Harcamanın temposunu tut.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Kayıt ol' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Giriş yap' })).toBeTruthy();
  });

  it('kayıt → onboarding (iki adım) → Bugün: sahte tutar yok, dönem motordan', async () => {
    const fake = createFakeSupabase({ profile: undefined });
    await start(fake);
    await press(await screen.findByTestId('welcome-sign-up').then(() => 'welcome-sign-up'));
    await screen.findByTestId('sign-up-screen');

    // İstemci doğrulaması: kısa parola sunucuya gitmez.
    await type('sign-up-name', 'Deniz');
    await type('sign-up-email', 'me@example.test');
    await type('sign-up-password', 'kisa');
    await press('sign-up-submit');
    expect(screen.getByText('Parola en az 8 karakter olmalı.')).toBeTruthy();
    expect(fake.auth.signUp).not.toHaveBeenCalled();

    await type('sign-up-password', 'yeni-parola-1');
    // Kullanım Koşulları kabul edilmeden hesap açılmaz; metinler oturumsuz okunabilir.
    await press('sign-up-submit');
    expect(screen.getByTestId('sign-up-accept-error')).toBeTruthy();
    expect(fake.auth.signUp).not.toHaveBeenCalled();
    await press('sign-up-privacy');
    await screen.findByTestId('legal-privacy');
    await act(async () => router.back());
    await fireEvent(screen.getByTestId('sign-up-accept'), 'valueChange', true);
    await press('sign-up-submit');
    expect(fake.auth.signUp).toHaveBeenCalledWith({
      email: 'me@example.test',
      password: 'yeni-parola-1',
      options: { data: { display_name: 'Deniz', terms_version: LEGAL_VERSIONS.terms, privacy_notice_version: LEGAL_VERSIONS.privacy } },
    });

    // Adım 1: dil ve bölge (cihazdan önerilir).
    expect(await screen.findByTestId('onboarding-step-1')).toBeTruthy();
    expect(screen.getByText('Adım 1/2')).toBeTruthy();
    expect(screen.getByText('Türkiye')).toBeTruthy();
    expect(screen.getByTestId('pref-other-languages').props.accessibilityState).toMatchObject({ disabled: true });
    await press('onboarding-continue');

    // Adım 2: maaş günü seçilmeden tamamlanamaz.
    await screen.findByTestId('onboarding-step-2');
    expect(screen.getByTestId('cycle-preview-empty')).toBeTruthy();
    expect(screen.getByTestId('onboarding-finish').props.accessibilityState).toMatchObject({ disabled: true });
    await press('payday-15');
    expect(screen.getByTestId('cycle-preview-range').props.children).toMatch(/^\d{1,2} \p{L}+ – \d{1,2} \p{L}+ · \d{2}\u00a0gün$/u);
    await press('onboarding-finish');

    expect(fake.rpc).toHaveBeenCalledWith('complete_onboarding', {
      p_locale: 'tr-TR',
      p_region: 'TR',
      p_timezone: 'Europe/Istanbul',
      p_currency: 'TRY',
      p_payday: 15,
      p_payday_adjust: 'previous_business_day',
    });

    expect(await screen.findByTestId('today-screen')).toBeTruthy();
    // Kurulum yapılmamış: selamlama, motorun dönem kartı ve kurulum çağrısı.
    expect(await screen.findByTestId('today-setup')).toBeTruthy();
    expect(screen.getByTestId('today-heading').props.children).toBe('Merhaba, Deniz');
    expect(screen.getByTestId('today-cycle-payday').props.children).toMatch(/^(Maaşa \d+ gün|Maaş yarın)$/);
    // Gelir ve cüzdan yokken hiçbir para tutarı gösterilmez.
    expect(screen.queryByText(/₺|TRY \d|\d+,\d{2}/)).toBeNull();
    // Bütün sekmeler çalışır; yalnızca Bugün seçilidir.
    expect(screen.getByTestId('tab-index').props.accessibilityState).toMatchObject({ selected: true, disabled: false });
    expect(screen.getByTestId('tab-analysis').props.accessibilityState).toMatchObject({ selected: false, disabled: false });
    expect(screen.getByTestId('tab-quick-add').props.accessibilityState).toMatchObject({ disabled: false });
    for (const tab of ['groups', 'goals']) {
      expect(screen.getByTestId(`tab-${tab}`).props.accessibilityState).toMatchObject({ selected: false, disabled: false });
    }
  });

  it('hatalı parola Türkçe hata gösterir; doğru parola onboarding tamamsa Bugün’e geçer', async () => {
    const fake = createFakeSupabase({ profile: onboarded, budget: { payday: 1 } });
    await start(fake, '/sign-in');
    await screen.findByTestId('sign-in-screen');
    await type('sign-in-email', ' ME@example.test ');
    await type('sign-in-password', 'yanlis-parola');
    await press('sign-in-submit');
    expect(await screen.findByText('E-posta ya da parola hatalı.')).toBeTruthy();

    await type('sign-in-password', 'dogru-parola');
    await press('sign-in-submit');
    expect(fake.auth.signInWithPassword).toHaveBeenLastCalledWith({ email: 'me@example.test', password: 'dogru-parola' });
    expect(await screen.findByTestId('today-screen')).toBeTruthy();
  });

  it('kayıtlı oturumla açılış doğrudan Bugün; ayarlardan çıkış karşılamaya döner', async () => {
    const fake = createFakeSupabase({ session: signedIn(), profile: onboarded });
    await start(fake);
    await screen.findByTestId('today-screen');
    await press('open-settings');
    await screen.findByTestId('settings-screen');
    expect(screen.getByText('me@example.test')).toBeTruthy();
    expect(screen.getByText('Her ayın 1. günü')).toBeTruthy();
    // Özet satırı saat dilimini Türkçe adıyla gösterir ("Europe/Istanbul" değil).
    expect(screen.getByText('İstanbul, TRY')).toBeTruthy();

    // Ağ yokken çıkış: oturum korunur ve kullanıcıya söylenir.
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
      void buttons?.find((b) => b.style === 'destructive')?.onPress?.();
    });
    fake.state.failSignOut = true;
    await press('sign-out');
    expect(await screen.findByTestId('settings-error')).toBeTruthy();
    expect(screen.getByTestId('settings-screen')).toBeTruthy();

    fake.state.failSignOut = false;
    await press('sign-out');
    expect(await screen.findByTestId('welcome-screen')).toBeTruthy();
    expect(alert).toHaveBeenCalledTimes(2);
    alert.mockRestore();
  });

  it('parola sıfırlama: kod → yeni parola; kod doğrulanınca uygulamaya parola kaydedilmeden geçilmez', async () => {
    const fake = createFakeSupabase({ profile: onboarded });
    await start(fake, '/forgot-password');
    await screen.findByTestId('forgot-email');
    await type('forgot-email', 'me@example.test');
    await press('forgot-send');
    expect(fake.auth.resetPasswordForEmail).toHaveBeenCalledWith('me@example.test');

    await screen.findByTestId('forgot-code');
    await type('forgot-code', '999999');
    await press('forgot-verify');
    expect(await screen.findByText('Kod hatalı ya da süresi dolmuş. Yeni kod isteyebilirsin.')).toBeTruthy();

    await type('forgot-code', '123456');
    await press('forgot-verify');
    expect(await screen.findByTestId('forgot-new-password')).toBeTruthy();
    // Oturum açıldı ve profil hazır, ama kurtarma sürdüğü için Bugün açılmaz.
    await waitFor(() => expect(fake.rpc).not.toHaveBeenCalled());
    expect(screen.queryByTestId('today-screen')).toBeNull();

    await type('forgot-new-password', 'yeni-parola-2');
    await type('forgot-confirm-password', 'yeni-parola-3');
    await press('forgot-save');
    expect(screen.getByText('Parolalar aynı değil.')).toBeTruthy();

    await type('forgot-confirm-password', 'yeni-parola-2');
    await press('forgot-save');
    expect(fake.auth.updateUser).toHaveBeenCalledWith({ password: 'yeni-parola-2' });
    expect(await screen.findByTestId('today-screen')).toBeTruthy();
  });

  it('kurtarma: iptal başarısızsa yerel oturum ve kalıcı işaret korunur, uygulamaya geçilmez; yeniden denenebilir', async () => {
    const fake = createFakeSupabase({ profile: onboarded });
    await start(fake, '/forgot-password');
    await screen.findByTestId('forgot-email');
    await type('forgot-email', 'me@example.test');
    await press('forgot-send');
    await screen.findByTestId('forgot-code');
    await type('forgot-code', '123456');
    await press('forgot-verify');
    await screen.findByTestId('forgot-new-password');
    // İşaret oturumla aynı güvenli depoda: uygulama kapanırsa kurtarma durumu kaybolmaz.
    expect(mockKeychain.get('tempo.recovery-pending')).toBe('1');

    // Ağ yokken vazgeçiş: yerel oturum silinemedi; ekran kalır, hata görünür, uygulamaya geçilmez.
    fake.state.failSignOut = true;
    await press('forgot-cancel');
    expect(await screen.findByTestId('forgot-error')).toBeTruthy();
    expect(screen.getByTestId('forgot-step-password')).toBeTruthy();
    expect(screen.queryByTestId('today-screen')).toBeNull();
    expect(mockKeychain.get('tempo.recovery-pending')).toBe('1');

    // Bağlantı gelince yeniden deneme: yerel oturum ve işaret silinir, karşılamaya dönülür.
    fake.state.failSignOut = false;
    await press('forgot-cancel');
    expect(await screen.findByTestId('welcome-screen')).toBeTruthy();
    expect(fake.auth.signOut).toHaveBeenLastCalledWith({ scope: 'local' });
    expect(mockKeychain.has('tempo.recovery-pending')).toBe(false);
  });

  it('kurtarma: yeniden açılışta (Keychain’de oturum + işaret) yalnızca parola adımı; parola kaydı uygulamaya geçirir', async () => {
    mockKeychain.set('tempo.recovery-pending', '1');
    const fake = createFakeSupabase({ session: signedIn(), profile: onboarded });
    await start(fake);
    expect(await screen.findByTestId('forgot-step-password')).toBeTruthy();
    expect(screen.queryByTestId('today-screen')).toBeNull();
    expect(screen.queryByTestId('welcome-screen')).toBeNull();

    await type('forgot-new-password', 'yeni-parola-2');
    await type('forgot-confirm-password', 'yeni-parola-2');
    await press('forgot-save');
    expect(await screen.findByTestId('today-screen')).toBeTruthy();
    expect(fake.auth.updateUser).toHaveBeenCalledWith({ password: 'yeni-parola-2' });
    expect(mockKeychain.has('tempo.recovery-pending')).toBe(false);
  });

  it('kurtarma: işaret okunamazsa (Keychain hatası) kapalı hata, uygulamaya geçilmez', async () => {
    const SecureStore = jest.requireMock('expo-secure-store') as { getItemAsync: jest.Mock };
    SecureStore.getItemAsync.mockRejectedValueOnce(new Error('keychain kilitli'));
    await start(createFakeSupabase({ session: signedIn(), profile: onboarded }));
    expect(await screen.findByTestId('forgot-step-password')).toBeTruthy();
    expect(screen.queryByTestId('today-screen')).toBeNull();
  });

  it('kurtarma: işaret var ama oturum yoksa (kod doğrulanmadan kapandı) işaret temizlenir, giriş normal çalışır', async () => {
    mockKeychain.set('tempo.recovery-pending', '1');
    const fake = createFakeSupabase({ profile: onboarded });
    await start(fake);
    expect(await screen.findByTestId('welcome-screen')).toBeTruthy();
    await waitFor(() => expect(mockKeychain.has('tempo.recovery-pending')).toBe(false));
    await press('welcome-sign-in');
    await type('sign-in-email', 'me@example.test');
    await type('sign-in-password', 'dogru-parola');
    await press('sign-in-submit');
    expect(await screen.findByTestId('today-screen')).toBeTruthy();
  });

  it('profil okunamazsa hata ekranı; yeniden deneme kurtarır', async () => {
    const fake = createFakeSupabase({ session: signedIn(), profile: onboarded });
    fake.state.failProfileReads = 1;
    await start(fake);
    expect(await screen.findByTestId('profile-error')).toBeTruthy();
    await press('profile-retry');
    expect(await screen.findByTestId('today-screen')).toBeTruthy();
  });

  it('ayarlardan maaş günü ve bölge değiştirilir, sunucuya yazılır', async () => {
    const fake = createFakeSupabase({ session: signedIn(), profile: onboarded, budget: { payday: 1, payday_adjust: 'none' } });
    await start(fake, '/settings/cycle');
    await screen.findByTestId('cycle-screen');
    expect(screen.getByTestId('cycle-save').props.accessibilityState).toMatchObject({ disabled: true });
    await press('payday-25');
    await press('adjust-next_business_day');
    await press('cycle-save');
    expect(await screen.findByTestId('cycle-saved')).toBeTruthy();
    expect(fake.state.budget).toMatchObject({ payday: 25, payday_adjust: 'next_business_day' });
  });
});
