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

/** Ekranda gösterilen tutar (₺1.234,56). */
export function money(amount: Minor, currency: CurrencyCode, options: Parameters<typeof formatMinor>[2] = {}): string {
  return formatMinor(amount, currency, options);
}

/** Para biriminin ondalık basamağı yoksa (JPY) klavye ondalık tuşu göstermez. */
export const keyboardFor = (currency: CurrencyCode): 'number-pad' | 'decimal-pad' =>
  minorDigits(currency) === 0 ? 'number-pad' : 'decimal-pad';
