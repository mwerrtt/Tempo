import { EngineError } from './errors';

/** ISO 4217 alphabetic code, e.g. "TRY". */
export type CurrencyCode = string;

/** Minor-unit exponent per ISO 4217. Unlisted valid codes default to 2. */
const MINOR_DIGITS: Readonly<Record<string, number>> = {
  TRY: 2, USD: 2, EUR: 2, GBP: 2, CHF: 2, MKD: 2, RSD: 2, AZN: 2, GEL: 2, AED: 2, SAR: 2,
  JPY: 0, KRW: 0,
  KWD: 3, BHD: 3, OMR: 3, JOD: 3, TND: 3,
};

const SYMBOLS: Readonly<Record<string, string>> = {
  TRY: '₺', USD: '$', EUR: '€', GBP: '£', JPY: '¥',
};

export function assertCurrency(code: string): CurrencyCode {
  if (!/^[A-Z]{3}$/.test(code)) {
    throw new EngineError('INVALID_CURRENCY', `Invalid ISO 4217 currency code: "${code}"`, { code });
  }
  return code;
}

export function minorDigits(code: CurrencyCode): number {
  assertCurrency(code);
  return MINOR_DIGITS[code] ?? 2;
}

export function currencySymbol(code: CurrencyCode): string | undefined {
  return SYMBOLS[code];
}
