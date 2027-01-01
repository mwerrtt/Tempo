import { errorMessageKey } from '../auth/errors';
import { validateCode, validateEmail, validateName, validatePassword } from '../auth/validation';
import { isBootstrapping, routeGroup } from '../navigation/routeGroup';
import { cycleSummary } from '../preferences/cycleSummary';
import { todayIn } from '../lib/dates';

describe('korumalı rota grubu', () => {
  const base = { status: 'signedIn', profileState: 'ready', onboarded: true, recoveryPending: false } as const;

  it('oturum durumuna göre tek grup açılır', () => {
    expect(routeGroup({ ...base, status: 'loading' })).toBe('splash');
    expect(routeGroup({ ...base, status: 'signedOut', profileState: 'idle' })).toBe('auth');
    expect(routeGroup({ ...base, profileState: 'loading' })).toBe('auth');
    expect(routeGroup({ ...base, profileState: 'error' })).toBe('profileError');
    expect(routeGroup({ ...base, onboarded: false })).toBe('onboarding');
    expect(routeGroup(base)).toBe('app');
  });

  it('kurtarma kodu doğrulanınca oturum açılsa da yeni parola kaydedilene dek kimlik ekranlarında kalınır', () => {
    expect(routeGroup({ ...base, recoveryPending: true })).toBe('auth');
    expect(routeGroup({ ...base, onboarded: false, recoveryPending: true })).toBe('auth');
  });

  it('açılış ekranı ilk oturum ve profil yüklenene kadar kalır', () => {
    expect(isBootstrapping({ status: 'loading', profileState: 'idle' })).toBe(true);
    expect(isBootstrapping({ status: 'signedIn', profileState: 'loading' })).toBe(true);
    expect(isBootstrapping({ status: 'signedIn', profileState: 'error' })).toBe(false);
    expect(isBootstrapping({ status: 'signedOut', profileState: 'idle' })).toBe(false);
  });
});

describe('kimlik doğrulama hataları ve doğrulama', () => {
  it('GoTrue ve PostgREST hatalarını Türkçe anahtara çevirir; sunucu mesajını göstermez', () => {
    expect(errorMessageKey({ name: 'AuthApiError', code: 'invalid_credentials', status: 400 })).toBe('error.invalidCredentials');
    expect(errorMessageKey({ code: 'user_already_exists', status: 422 })).toBe('error.userExists');
    expect(errorMessageKey({ code: 'weak_password', status: 422 })).toBe('error.weakPassword');
    expect(errorMessageKey({ code: 'otp_expired', status: 403 })).toBe('error.codeInvalid');
    expect(errorMessageKey({ code: 'over_email_send_rate_limit', status: 429 })).toBe('error.rateLimited');
    expect(errorMessageKey({ name: 'AuthRetryableFetchError', message: 'Network request failed', status: 0 })).toBe('error.network');
    expect(errorMessageKey(new TypeError('Network request failed'))).toBe('error.network');
    expect(errorMessageKey({ code: '22023', message: 'invalid time zone' })).toBe('error.invalidPreference');
    expect(errorMessageKey({ code: 'PGRST301' })).toBe('error.sessionExpired');
    expect(errorMessageKey({ status: 500, message: 'internal' })).toBe('error.unknown');
    expect(errorMessageKey(null)).toBe('error.unknown');
  });

  it('istemci doğrulaması', () => {
    expect(validateEmail(' Kisi@Ornek.com ')).toBeNull();
    expect(validateEmail('kisi@ornek')).toBe('validation.emailInvalid');
    expect(validatePassword('1234567')).toBe('validation.passwordShort');
    expect(validatePassword('12345678')).toBeNull();
    expect(validateName('  ')).toBe('validation.nameRequired');
    expect(validateName('x'.repeat(61))).toBe('validation.nameRequired');
    expect(validateName('Deniz')).toBeNull();
    expect(validateCode('12345')).toBe('validation.codeInvalid');
    expect(validateCode('123456')).toBeNull();
  });
});

describe('maaş dönemi özeti (motor)', () => {
  it('15. gün, hafta sonu önceki iş günü: 2026-12-04 için dönem 13 Kasım – 14 Aralık', () => {
    // 15 Kasım 2026 Pazar → 13 Kasım Cuma; 15 Aralık 2026 Salı.
    expect(cycleSummary({ payday: 15, adjust: 'previous_business_day' }, '2026-12-04')).toEqual({
      start: '2026-11-13',
      lastDay: '2026-12-14',
      lengthDays: 32,
      day: 22,
      daysToPayday: 11,
    });
  });

  it('31. gün kısa aylarda ayın son gününe kayar', () => {
    const s = cycleSummary({ payday: 31, adjust: 'none' }, '2027-02-10');
    expect(s.start).toBe('2027-01-31');
    expect(s.lastDay).toBe('2027-02-27');
  });

  it('bugünün tarihi kullanıcının saat diliminde alınır', () => {
    const instant = new Date('2026-12-04T22:30:00Z');
    expect(todayIn('Europe/Istanbul', instant)).toBe('2026-12-05');
    expect(todayIn('America/New_York', instant)).toBe('2026-12-04');
  });
});
