import { EngineError, formatMinor, minorDigits, parseMajor, type CurrencyCode, type Minor } from '@tempo/financial-engine';

import type { MessageKey } from '../i18n';

export type AmountResult = { ok: true; value: Minor } | { ok: false; key: MessageKey };

interface Options {
  allowNegative?: boolean;
  allowZero?: boolean;
  /** Boş metin sıfır sayılır (açılış bakiyesi gibi isteğe bağlı alanlar). */
  emptyAsZero?: boolean;
}

/**
 * Kullanıcının yazdığı tutarı (Türkçe biçim: "1.250,50") motorun ayrıştırıcısıyla
 * küçük birime çevirir. Para biriminin ondalık basamağından fazlası, güvenli aralık
 * dışı ve geçersiz biçim ayrı Türkçe hatalarla reddedilir; tahmin yapılmaz.
 */
export function parseAmount(text: string, currency: CurrencyCode, options: Options = {}): AmountResult {
  const trimmed = text.trim();
  if (!trimmed) return options.emptyAsZero ? { ok: true, value: 0 } : { ok: false, key: 'amount.required' };
  let value: Minor;
  try {
    value = parseMajor(trimmed, currency, 'tr');
  } catch (e) {
    if (e instanceof EngineError && e.code === 'UNSAFE_INTEGER') return { ok: false, key: 'amount.tooLarge' };
    return { ok: false, key: 'amount.invalid' };
  }
  if (value < 0 && !options.allowNegative) return { ok: false, key: 'amount.positive' };
  if (value === 0 && !options.allowZero) return { ok: false, key: 'amount.positive' };
  return { ok: true, value: value === 0 ? 0 : value };
}

/** Düzenleme alanı için tutarın yazılabilir biçimi: "1250,5" değil "1.250,50"; simge yok. */
export function amountInputText(amount: Minor, currency: CurrencyCode): string {
  return formatMinor(amount, currency, { symbol: false });
}

/**
 * Ekranda gösterilen tutar (₺1.234,56). Eksi tutar kısa çizgiyle değil eksi işaretiyle
 * (U+2212) yazılır; giriş alanı ve dışa aktarma `-` kullanmaya devam eder.
 */
export function money(amount: Minor, currency: CurrencyCode, options: Parameters<typeof formatMinor>[2] = {}): string {
  return formatMinor(amount, currency, options).replace(/^-/, '−');
}

/** Para biriminin ondalık basamağı yoksa (JPY) klavye ondalık tuşu göstermez. */
export const keyboardFor = (currency: CurrencyCode): 'number-pad' | 'decimal-pad' =>
  minorDigits(currency) === 0 ? 'number-pad' : 'decimal-pad';

/**
 * Elle girilen kur: "36,50" ya da "36.50" → "36.50". Pozitif, en çok 12 tam ve
 * 12 ondalık basamak (SQL numeric(24,12) ile aynı sınır). Geçersizse `null`.
 */
export function parseRate(text: string): string | null {
  let v = text.trim().replace(/\s/g, '');
  if (v.includes(',')) v = v.replace(/\./g, '').replace(',', '.');
  if (!/^\d{1,12}(\.\d{1,12})?$/.test(v)) return null;
  if (!/[1-9]/.test(v)) return null;
  return v.replace(/^0+(?=\d)/, '');
}

/** Saklanan kuru Türkçe girişe çevirir: "36.500000000000" → "36,5". */
export function rateInputText(rate: string): string {
  const [int, frac = ''] = rate.split('.');
  const trimmed = frac.replace(/0+$/, '');
  return trimmed ? `${int},${trimmed}` : (int ?? '');
}
