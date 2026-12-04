import { resolve } from 'node:path';

import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Alert } from 'react-native';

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
    await press('sign-up-submit');
    expect(fake.auth.signUp).toHaveBeenCalledWith({
      email: 'me@example.test',
      password: 'yeni-parola-1',
      options: { data: { display_name: 'Deniz' } },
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
    expect(screen.getByTestId('cycle-preview-range').props.children).toMatch(/^\d{1,2} \p{L}+ – \d{1,2} \p{L}+ · \d{2} gün$/u);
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
    expect(screen.getByText('Merhaba, Deniz')).toBeTruthy();
    expect(screen.getByTestId('today-cycle-payday').props.children).toMatch(/^(Maaşa \d+ gün|Maaş yarın)$/);
    expect(screen.getByTestId('today-empty')).toBeTruthy();
    // Gelir ve cüzdan yokken hiçbir para tutarı gösterilmez.
    expect(screen.queryByText(/₺|TRY \d|\d+,\d{2}/)).toBeNull();
    // Yalnızca Bugün sekmesi çalışır; diğerleri devre dışı.
    expect(screen.getByTestId('tab-index').props.accessibilityState).toMatchObject({ selected: true, disabled: false });
    for (const tab of ['analysis', 'quick-add', 'groups', 'goals']) {
      expect(screen.getByTestId(`tab-${tab}`).props.accessibilityState).toMatchObject({ disabled: true });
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
    expect(screen.getByText('İstanbul · TRY')).toBeTruthy();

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
