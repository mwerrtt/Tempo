import { EngineError } from './errors';

export type CurrencyCode = string;

/**
 * Canonical currency registry (ADR-024).
 *
 * Source: ISO 4217 List One (current currencies and funds), published by SIX
 * Financial Information as ISO 4217 maintenance agency, edition 2026-09-17,
 * read 2026-12-04. Only active fiat currencies are `active`. Funds (BOV, CHE,
 * CHW, CLF, COU, MXV, USN, UYI, UYW, XAD), precious metals, SDR, bond-market
 * units, test and "no currency" codes are excluded on purpose.
 *
 * `historical` codes come from ISO 4217 List Three (withdrawn since 2015 and no
 * longer in List One). They stay readable so old records keep their exact
 * precision, but they cannot be chosen for new wallets, groups or goals.
 *
 * The SQL table public.currencies is seeded with the same rows; a DB test
 * keeps both in sync. Updating the list = new engine release + forward-only
 * migration, never an in-place edit of an old migration.
 */
export const CURRENCY_REGISTRY_SOURCE = {
  standard: 'ISO 4217',
  list: 'List One',
  publisher: 'SIX Financial Information (ISO 4217 maintenance agency)',
  published: '2026-09-17',
  retrieved: '2026-12-04',
} as const;

export type CurrencyStatus = 'active' | 'historical';

export interface CurrencyInfo {
  code: CurrencyCode;
  /** ISO 4217 numeric code, zero-padded ("008"). */
  numeric: string;
  /** Minor-unit exponent: 0 (JPY), 2 (TRY), 3 (KWD). */
  minorDigits: number;
  status: CurrencyStatus;
  /** Withdrawal month (YYYY-MM) for historical codes. */
  withdrawn?: string;
}

/** CODE + 3-digit numeric + exponent, e.g. "TRY9492". */
const ACTIVE = [
  'AED7842 AFN9712 ALL0082 AMD0512 AOA9732 ARS0322 AUD0362 AWG5332 AZN9442 BAM9772 BBD0522 BDT0502',
  'BHD0483 BIF1080 BMD0602 BND0962 BOB0682 BRL9862 BSD0442 BTN0642 BWP0722 BYN9332 BZD0842 CAD1242',
  'CDF9762 CHF7562 CLP1520 CNY1562 COP1702 CRC1882 CUP1922 CVE1322 CZK2032 DJF2620 DKK2082 DOP2142',
  'DZD0122 EGP8182 ERN2322 ETB2302 EUR9782 FJD2422 FKP2382 GBP8262 GEL9812 GHS9362 GIP2922 GMD2702',
  'GNF3240 GTQ3202 GYD3282 HKD3442 HNL3402 HTG3322 HUF3482 IDR3602 ILS3762 INR3562 IQD3683 IRR3642',
  'ISK3520 JMD3882 JOD4003 JPY3920 KES4042 KGS4172 KHR1162 KMF1740 KPW4082 KRW4100 KWD4143 KYD1362',
  'KZT3982 LAK4182 LBP4222 LKR1442 LRD4302 LSL4262 LYD4343 MAD5042 MDL4982 MGA9692 MKD8072 MMK1042',
  'MNT4962 MOP4462 MRU9292 MUR4802 MVR4622 MWK4542 MXN4842 MYR4582 MZN9432 NAD5162 NGN5662 NIO5582',
  'NOK5782 NPR5242 NZD5542 OMR5123 PAB5902 PEN6042 PGK5982 PHP6082 PKR5862 PLN9852 PYG6000 QAR6342',
  'RON9462 RSD9412 RUB6432 RWF6460 SAR6822 SBD0902 SCR6902 SDG9382 SEK7522 SGD7022 SHP6542 SLE9252',
  'SOS7062 SRD9682 SSP7282 STN9302 SVC2222 SYP7602 SZL7482 THB7642 TJS9722 TMT9342 TND7883 TOP7762',
  'TRY9492 TTD7802 TWD9012 TZS8342 UAH9802 UGX8000 USD8402 UYU8582 UZS8602 VED9262 VES9282 VND7040',
  'VUV5480 WST8822 XAF9500 XCD9512 XCG5322 XOF9520 XPF9530 YER8862 ZAR7102 ZMW9672 ZWG9242',
].join(' ');

/** Withdrawn codes kept for old records: CODE + numeric + exponent + withdrawal month. */
const HISTORICAL = [
  'ANG5322:2025-03', 'BGN9752:2026-01', 'BYR9740:2017-01', 'CUC9312:2021-06', 'HRK1912:2023-01',
  'MRO4782:2017-12', 'SLL6942:2023-12', 'STD6782:2017-12', 'VEF9372:2018-08', 'ZWL9322:2024-09',
];

const REGISTRY: ReadonlyMap<CurrencyCode, CurrencyInfo> = (() => {
  const map = new Map<CurrencyCode, CurrencyInfo>();
  for (const token of ACTIVE.split(' ')) {
    map.set(token.slice(0, 3), { code: token.slice(0, 3), numeric: token.slice(3, 6), minorDigits: Number(token[6]), status: 'active' });
  }
  for (const token of HISTORICAL) {
    const [head, withdrawn] = token.split(':') as [string, string];
    map.set(head.slice(0, 3), {
      code: head.slice(0, 3), numeric: head.slice(3, 6), minorDigits: Number(head[6]), status: 'historical', withdrawn,
    });
  }
  return map;
})();

/** Display symbols only where they are unambiguous in Turkish UI; others show the ISO code. */
const SYMBOLS: Readonly<Record<string, string>> = { TRY: '₺', USD: '$', EUR: '€', GBP: '£', JPY: '¥' };

function lookup(code: string): CurrencyInfo {
  if (typeof code !== 'string' || !/^[A-Z]{3}$/.test(code)) {
    throw new EngineError('INVALID_CURRENCY', `Invalid ISO 4217 currency code: "${String(code)}"`, { code });
  }
  const info = REGISTRY.get(code);
  if (!info) {
    throw new EngineError('UNSUPPORTED_CURRENCY', `Currency "${code}" is not an ISO 4217 fiat currency supported by Tempo`, { code });
  }
  return info;
}

/** Registry entry for an active or historical code; throws for anything else. */
export function currencyInfo(code: CurrencyCode): CurrencyInfo {
  return lookup(code);
}

/**
 * Accepts active and historical codes: use for amounts, ledger entries and
 * conversions so existing records (e.g. HRK before the euro) stay valid.
 */
export function assertCurrency(code: string): CurrencyCode {
  return lookup(code).code;
}

/** Accepts only active fiat currencies: use when creating wallets, groups, goals or settings. */
export function assertSelectableCurrency(code: string): CurrencyCode {
  const info = lookup(code);
  if (info.status !== 'active') {
    throw new EngineError('UNSUPPORTED_CURRENCY', `Currency "${code}" was withdrawn (${info.withdrawn}) and cannot be used for new records`, {
      code,
    });
  }
  return info.code;
}

/** Exact minor-unit exponent. Never defaults: unknown codes throw. */
export function minorDigits(code: CurrencyCode): number {
  return lookup(code).minorDigits;
}

/** Active fiat currencies, alphabetical. */
export function supportedCurrencies(): CurrencyInfo[] {
  return [...REGISTRY.values()].filter((c) => c.status === 'active');
}

/** Every registry entry (active and historical), alphabetical by code. */
export function allRegistryCurrencies(): CurrencyInfo[] {
  return [...REGISTRY.values()].sort((a, b) => (a.code < b.code ? -1 : 1));
}

export function currencySymbol(code: CurrencyCode): string | undefined {
  return SYMBOLS[code];
}
