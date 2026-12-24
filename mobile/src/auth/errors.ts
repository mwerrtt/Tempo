import type { MessageKey } from '../i18n';

/**
 * Supabase Auth (GoTrue) ve PostgREST hatalarını kullanıcıya gösterilecek
 * Türkçe anahtara çevirir. Sunucu mesajı olduğu gibi gösterilmez: İngilizcedir
 * ve iç ayrıntı sızdırabilir. Hata kodları GoTrue v2 `error_code` alanıdır.
 */
const AUTH_CODES: Record<string, MessageKey> = {
  invalid_credentials: 'error.invalidCredentials',
  user_already_exists: 'error.userExists',
  email_exists: 'error.userExists',
  weak_password: 'error.weakPassword',
  email_address_invalid: 'error.emailInvalid',
  validation_failed: 'error.emailInvalid',
  over_email_send_rate_limit: 'error.rateLimited',
  over_request_rate_limit: 'error.rateLimited',
  over_sms_send_rate_limit: 'error.rateLimited',
  otp_expired: 'error.codeInvalid',
  otp_disabled: 'error.codeInvalid',
  same_password: 'error.samePassword',
  email_not_confirmed: 'error.emailNotConfirmed',
  signup_disabled: 'error.signupDisabled',
  email_provider_disabled: 'error.signupDisabled',
  session_not_found: 'error.sessionExpired',
  session_expired: 'error.sessionExpired',
  refresh_token_not_found: 'error.sessionExpired',
  refresh_token_already_used: 'error.sessionExpired',
  bad_jwt: 'error.sessionExpired',
  no_authorization: 'error.sessionExpired',
};

/** Postgres SQLSTATE: geçersiz değer (22023) ve kısıt ihlali (23514, 22001). */
const PG_INVALID = new Set(['22023', '23514', '22001', '22P02']);

const NETWORK_MESSAGES = /network request failed|failed to fetch|load failed|networkerror|fetch failed|timed? ?out/i;

interface ErrorLike {
  name?: unknown;
  code?: unknown;
  status?: unknown;
  message?: unknown;
}

export function errorMessageKey(error: unknown): MessageKey {
  if (!error || typeof error !== 'object') return 'error.unknown';
  const e = error as ErrorLike;
  const code = typeof e.code === 'string' ? e.code : undefined;
  const message = typeof e.message === 'string' ? e.message : '';

  if (e.name === 'AuthRetryableFetchError' || NETWORK_MESSAGES.test(message)) return 'error.network';
  if (code && AUTH_CODES[code]) return AUTH_CODES[code];
  if (code && PG_INVALID.has(code)) return 'error.invalidPreference';
  if (code === 'PGRST301' || code === 'PGRST303' || e.status === 401) return 'error.sessionExpired';
  if (e.status === 429) return 'error.rateLimited';
  if (e.name === 'AuthSessionMissingError') return 'error.sessionExpired';
  return 'error.unknown';
}

/**
 * Defter ve kişisel finans yazmalarının hataları (ADR-040). SQL hata kodları
 * sunucu mesajı gösterilmeden Türkçe anahtara çevrilir; tanınmayanlar
 * kimlik/ağ eşlemesine düşer.
 */
export function dataErrorKey(error: unknown): MessageKey {
  if (error instanceof Error && error.name === 'MoneyRangeError') return 'error.amountRange';
  if (!error || typeof error !== 'object') return 'error.unknown';
  const e = error as ErrorLike;
  const code = typeof e.code === 'string' ? e.code : undefined;
  const message = typeof e.message === 'string' ? e.message : '';
  switch (code) {
    case 'PT409':
      return /corrected|replaced/i.test(message) ? 'error.alreadyCorrected' : 'error.conflict';
    case '23505':
      return /plan|occurrence|settled/i.test(message) ? 'error.planSettled' : 'error.duplicate';
    case 'PT429':
      return 'error.rateLimited';
    case 'PT403':
      return 'error.reauth';
    case '22003':
      return 'error.amountRange';
    case '23503':
      return 'error.notFound';
    case '42501':
      return 'error.forbidden';
    case '22023':
    case '23514':
    case '22001':
    case '22P02':
    case '22007':
    case '22008':
      return 'error.invalidData';
    default:
      return errorMessageKey(error);
  }
}
