import { getCalendars, getLocales } from 'expo-localization';

import type { PickerOption } from '../components/ui/PickerSheet';
import type { Preferences } from '../data/account';
import { locale, t, type MessageKey } from '../i18n';
import { tr } from '../i18n/tr';

/** Arayüz dili şimdilik yalnızca Türkçe; diğer diller V2 (ADR-028, PRODUCT_BACKLOG). */
export const APP_LOCALE = 'tr-TR';
export const DEFAULT_PREFERENCES: Preferences = {
  locale: APP_LOCALE,
  region: 'TR',
  timezone: 'Europe/Istanbul',
  currency: 'TRY',
};

const keyOf = (prefix: string, code: string) => `${prefix}.${code}` as MessageKey;
const hasKey = (key: string): key is MessageKey => key in tr;

/** Katalogda adı olan bölgeler; Türkiye başta, diğerleri Türkçe alfabeye göre. */
export const REGION_CODES: readonly string[] = Object.keys(tr)
  .filter((k) => k.startsWith('region.'))
  .map((k) => k.slice('region.'.length));

export function regionLabel(code: string): string {
  const key = keyOf('region', code);
  return hasKey(key) ? t(key) : code;
}

export function regionOptions(): PickerOption[] {
  const collator = new Intl.Collator(locale);
  return [...REGION_CODES]
    .sort((a, b) => (a === 'TR' ? -1 : b === 'TR' ? 1 : collator.compare(regionLabel(a), regionLabel(b))))
    .map((code) => ({ value: code, label: regionLabel(code), detail: code }));
}

/** Intl.supportedValuesOf olmayan motorlar için sık kullanılan IANA saat dilimleri. */
const FALLBACK_TIMEZONES = [
  'Europe/Istanbul', 'Europe/London', 'Europe/Dublin', 'Europe/Lisbon', 'Europe/Madrid', 'Europe/Paris',
  'Europe/Brussels', 'Europe/Amsterdam', 'Europe/Berlin', 'Europe/Zurich', 'Europe/Vienna', 'Europe/Rome',
  'Europe/Copenhagen', 'Europe/Oslo', 'Europe/Stockholm', 'Europe/Warsaw', 'Europe/Athens', 'Europe/Sofia',
  'Europe/Bucharest', 'Europe/Kyiv', 'Europe/Moscow', 'Asia/Nicosia', 'Asia/Tbilisi', 'Asia/Baku', 'Asia/Dubai',
  'Asia/Qatar', 'Asia/Riyadh', 'Asia/Almaty', 'Asia/Kolkata', 'Asia/Shanghai', 'Asia/Tokyo', 'Australia/Sydney',
  'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'America/Toronto', 'UTC',
];

export function timezoneIds(extra: readonly string[] = []): string[] {
  let ids: string[] = FALLBACK_TIMEZONES;
  try {
    const supported = (Intl as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf?.('timeZone');
    if (supported && supported.length > 0) ids = supported;
  } catch {
    // Yedek listeyle devam.
  }
  return [...new Set([...extra.filter(Boolean), ...ids])];
}

const hasTimezoneName = (id: string) => hasKey(keyOf('tz', id));

/**
 * Katalogdaki şehirler Türkçe adıyla ("Europe/Istanbul" → "İstanbul", "Europe/London" → "Londra");
 * diğerleri kimliğin son bölümünden ("America/Argentina/Buenos_Aires" → "Buenos Aires").
 */
export function timezoneLabel(id: string): string {
  const key = keyOf('tz', id);
  if (hasKey(key)) return t(key);
  const city = id.split('/').pop() ?? id;
  return city.replace(/_/g, ' ');
}

/**
 * Türkçe adı olan saat dilimleri başta (İstanbul ilk, diğerleri Türk alfabesine göre),
 * ardından kalanlar kimlik sırasıyla. Seçili değer listede yoksa eklenir.
 */
export function timezoneOptions(extra: readonly string[] = []): PickerOption[] {
  const collator = new Intl.Collator(locale);
  const ids = timezoneIds(extra);
  const named = ids
    .filter(hasTimezoneName)
    .sort((a, b) => (a === DEFAULT_PREFERENCES.timezone ? -1 : b === DEFAULT_PREFERENCES.timezone ? 1 : collator.compare(timezoneLabel(a), timezoneLabel(b))));
  const rest = ids.filter((id) => !hasTimezoneName(id));
  return [...named, ...rest].map((id) => ({ value: id, label: timezoneLabel(id), detail: id }));
}

const hasCurrencyName = (code: string) => hasKey(keyOf('currency', code));

export function currencyLabel(code: string): string {
  const key = keyOf('currency', code);
  return hasKey(key) ? `${t(key)} (${code})` : code;
}

/**
 * Sunucudaki etkin para birimleri: Türk lirası başta, adı katalogda olanlar Türkçe ada
 * göre (Türk alfabesi), adı olmayanlar ISO koduna göre sonda.
 */
export function currencyOptions(codes: readonly string[]): PickerOption[] {
  const collator = new Intl.Collator(locale);
  const unique = [...new Set(codes)];
  const named = unique
    .filter(hasCurrencyName)
    .sort((a, b) => (a === DEFAULT_PREFERENCES.currency ? -1 : b === DEFAULT_PREFERENCES.currency ? 1 : collator.compare(currencyLabel(a), currencyLabel(b))));
  const rest = unique.filter((c) => !hasCurrencyName(c)).sort();
  return [...named, ...rest].map((code) => ({ value: code, label: currencyLabel(code), detail: undefined }));
}

/**
 * Cihaz ayarından öneri (expo-localization). Arayüz dili yine Türkçe kalır;
 * bölge katalogda yoksa Türkiye, para birimi ISO listesinde yoksa TRY önerilir.
 */
export function suggestedPreferences(activeCurrencies?: readonly string[]): Preferences {
  let region = DEFAULT_PREFERENCES.region;
  let currency = DEFAULT_PREFERENCES.currency;
  let timezone = DEFAULT_PREFERENCES.timezone;
  try {
    const device = getLocales()[0];
    if (device?.regionCode && REGION_CODES.includes(device.regionCode)) region = device.regionCode;
    if (device?.currencyCode && /^[A-Z]{3}$/.test(device.currencyCode)) {
      if (!activeCurrencies || activeCurrencies.includes(device.currencyCode)) currency = device.currencyCode;
    }
    const zone = getCalendars()[0]?.timeZone;
    if (zone) timezone = zone;
  } catch {
    // Varsayılanlar kalır.
  }
  return { locale: APP_LOCALE, region, timezone, currency };
}
