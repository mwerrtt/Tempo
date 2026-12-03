import { assertCurrency, currencySymbol, minorDigits, type CurrencyCode } from './currency';
import { EngineError } from './errors';

/**
 * Monetary amount as an integer count of minor units (kuruş for TRY).
 * Floats are never used for money. Values are guarded to stay within
 * Number.MAX_SAFE_INTEGER (~90 trillion TRY), and any intermediate
 * multiplication/division runs on BigInt.
 */
export type Minor = number;

/** half_up rounds half away from zero. half_even is banker's rounding. */
export type RoundingMode = 'half_even' | 'half_up' | 'floor' | 'ceil' | 'trunc';

const MAX = BigInt(Number.MAX_SAFE_INTEGER);
const MIN = BigInt(Number.MIN_SAFE_INTEGER);

export function assertMinor(value: number, label = 'amount'): Minor {
  if (!Number.isSafeInteger(value)) {
    throw new EngineError('UNSAFE_INTEGER', `${label} must be a safe integer in minor units, got ${value}`, { label, value });
  }
  return value === 0 ? 0 : value; // normalizes -0
}

export function assertPositive(value: number, label = 'amount'): Minor {
  assertMinor(value, label);
  if (value <= 0) throw new EngineError('INVALID_AMOUNT', `${label} must be > 0, got ${value}`, { label, value });
  return value;
}

export function assertNonNegative(value: number, label = 'amount'): Minor {
  assertMinor(value, label);
  if (value < 0) throw new EngineError('INVALID_AMOUNT', `${label} must be >= 0, got ${value}`, { label, value });
  return value;
}

export function toSafeNumber(value: bigint, label = 'result'): Minor {
  if (value > MAX || value < MIN) {
    throw new EngineError('UNSAFE_INTEGER', `${label} overflows the safe integer range`, { label, value: value.toString() });
  }
  return Number(value) || 0;
}

/** Sum with an overflow check after every addition. */
export function sumMinor(values: Iterable<number>): Minor {
  let total = 0;
  for (const v of values) {
    assertMinor(v);
    total += v;
    if (!Number.isSafeInteger(total)) throw new EngineError('UNSAFE_INTEGER', 'sum overflows the safe integer range');
  }
  return total === 0 ? 0 : total;
}

export function add(a: Minor, b: Minor): Minor {
  return sumMinor([a, b]);
}

export function sub(a: Minor, b: Minor): Minor {
  return sumMinor([a, -assertMinor(b)]);
}

export function negate(a: Minor): Minor {
  assertMinor(a);
  return a === 0 ? 0 : -a;
}

export function maxMinor(...values: Minor[]): Minor {
  return values.reduce((m, v) => (v > m ? v : m));
}

export function minMinor(...values: Minor[]): Minor {
  return values.reduce((m, v) => (v < m ? v : m));
}

/** Integer division of BigInts with an explicit rounding mode. */
export function divRound(numerator: bigint, denominator: bigint, mode: RoundingMode = 'half_even'): bigint {
  if (denominator === 0n) throw new EngineError('INVALID_INPUT', 'division by zero');
  let n = numerator;
  let d = denominator;
  if (d < 0n) {
    n = -n;
    d = -d;
  }
  const q = n / d; // truncates toward zero
  const r = n % d; // same sign as n
  if (r === 0n) return q;
  const negative = n < 0n;
  const awayFromZero = negative ? q - 1n : q + 1n;
  const twiceRemainder = (negative ? -r : r) * 2n;
  switch (mode) {
    case 'trunc':
      return q;
    case 'floor':
      return negative ? q - 1n : q;
    case 'ceil':
      return negative ? q : q + 1n;
    case 'half_up':
      return twiceRemainder >= d ? awayFromZero : q;
    case 'half_even':
      if (twiceRemainder > d) return awayFromZero;
      if (twiceRemainder < d) return q;
      return q % 2n === 0n ? q : awayFromZero;
  }
}

/** amount × numerator ÷ denominator, computed exactly and rounded once. */
export function mulDiv(
  amount: Minor,
  numerator: number | bigint,
  denominator: number | bigint,
  mode: RoundingMode = 'half_even',
): Minor {
  assertMinor(amount);
  const num = typeof numerator === 'bigint' ? numerator : BigInt(assertInteger(numerator, 'numerator'));
  const den = typeof denominator === 'bigint' ? denominator : BigInt(assertInteger(denominator, 'denominator'));
  return toSafeNumber(divRound(BigInt(amount) * num, den, mode));
}

function assertInteger(value: number, label: string): number {
  if (!Number.isSafeInteger(value)) throw new EngineError('INVALID_INPUT', `${label} must be a safe integer, got ${value}`);
  return value;
}

/** Applies a percentage expressed in basis points (10000 = 100%). */
export function percentOf(amount: Minor, basisPoints: number, mode: RoundingMode = 'half_even'): Minor {
  return mulDiv(amount, basisPoints, 10_000, mode);
}

/**
 * Splits `total` into parts proportional to non-negative integer `weights`.
 * The parts always sum exactly to `total` (largest-remainder method).
 * Ties in remainder go to the earlier index, so the result is deterministic.
 */
export function allocate(total: Minor, weights: readonly number[]): Minor[] {
  assertMinor(total, 'total');
  if (weights.length === 0) throw new EngineError('INVALID_INPUT', 'allocate needs at least one weight');
  let weightSum = 0n;
  for (const w of weights) {
    if (!Number.isSafeInteger(w) || w < 0) {
      throw new EngineError('INVALID_INPUT', `weights must be non-negative safe integers, got ${w}`);
    }
    weightSum += BigInt(w);
  }
  if (weightSum === 0n) throw new EngineError('INVALID_INPUT', 'weights must not all be zero');

  const sign = total < 0 ? -1n : 1n;
  const absTotal = BigInt(Math.abs(total));
  const parts: bigint[] = [];
  const remainders: { index: number; remainder: bigint }[] = [];
  let allocated = 0n;
  weights.forEach((w, index) => {
    const product = absTotal * BigInt(w);
    const share = product / weightSum;
    parts.push(share);
    remainders.push({ index, remainder: product % weightSum });
    allocated += share;
  });

  let leftover = absTotal - allocated;
  remainders.sort((a, b) => {
    if (a.remainder === b.remainder) return a.index - b.index;
    return b.remainder > a.remainder ? 1 : -1;
  });
  for (let k = 0; leftover > 0n; k++, leftover--) {
    const target = remainders[k];
    if (!target) throw new EngineError('INVALID_INPUT', 'allocation invariant violated');
    parts[target.index] = (parts[target.index] ?? 0n) + 1n;
  }
  return parts.map((p) => toSafeNumber(p * sign));
}

export function allocateEvenly(total: Minor, count: number): Minor[] {
  if (!Number.isSafeInteger(count) || count < 1) throw new EngineError('INVALID_INPUT', `count must be >= 1, got ${count}`);
  return allocate(total, new Array<number>(count).fill(1));
}

/** Parses a positive decimal string such as "38.4521" into an exact fraction. */
export function parseDecimal(value: string): { numerator: bigint; denominator: bigint } {
  const match = /^(\d+)(?:\.(\d{1,12}))?$/.exec(value.trim());
  if (!match) throw new EngineError('INVALID_RATE', `Invalid decimal "${value}"`);
  const fraction = match[2] ?? '';
  return {
    numerator: BigInt(`${match[1]}${fraction}`),
    denominator: 10n ** BigInt(fraction.length),
  };
}

/**
 * Converts between currencies using `rate` = units of `to` per 1 unit of `from`
 * (decimal string, stored as a snapshot with the transaction). Rounded once.
 */
export function convert(
  amount: Minor,
  from: CurrencyCode,
  to: CurrencyCode,
  rate: string,
  mode: RoundingMode = 'half_even',
): Minor {
  assertMinor(amount);
  assertCurrency(from);
  assertCurrency(to);
  const { numerator, denominator } = parseDecimal(rate);
  if (from === to) {
    if (numerator !== denominator) throw new EngineError('INVALID_RATE', 'same-currency conversion requires rate 1');
    return amount;
  }
  if (numerator === 0n) throw new EngineError('INVALID_RATE', 'rate must be > 0');
  const scaleTo = 10n ** BigInt(minorDigits(to));
  const scaleFrom = 10n ** BigInt(minorDigits(from));
  return toSafeNumber(divRound(BigInt(amount) * numerator * scaleTo, denominator * scaleFrom, mode), 'converted amount');
}

/**
 * Parses user input into minor units. Turkish style by default: "1.234,56".
 * A lone dot is accepted as a decimal separator ("12.5") unless it forms
 * valid thousand groups ("1.250" → 1250). Never rounds silently.
 */
export function parseMajor(input: string, currency: CurrencyCode, locale: 'tr' | 'en' = 'tr'): Minor {
  const digits = minorDigits(currency);
  let s = input.trim().replace(/[\s ₺$€£¥]/g, '').replace(/^(TRY|TL|USD|EUR|GBP)/i, '').replace(/(TRY|TL|USD|EUR|GBP)$/i, '');
  let negative = false;
  if (s.startsWith('-') || s.startsWith('−')) {
    negative = true;
    s = s.slice(1);
  }
  let normalized: string;
  if (locale === 'tr') {
    if (s.includes(',')) {
      const [intPart, fracPart, ...rest] = s.split(',');
      if (rest.length > 0 || intPart === undefined) throw invalidInput(input);
      if (intPart.includes('.') && !/^\d{1,3}(\.\d{3})+$/.test(intPart)) throw invalidInput(input);
      normalized = `${intPart.replace(/\./g, '')}.${fracPart ?? ''}`;
    } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
      normalized = s.replace(/\./g, '');
    } else {
      normalized = s;
    }
  } else {
    if (s.includes(',') && !/^\d{1,3}(,\d{3})+(\.\d*)?$/.test(s)) throw invalidInput(input);
    normalized = s.replace(/,/g, '');
  }
  const match = /^(\d+)(?:\.(\d*))?$/.exec(normalized);
  if (!match) throw invalidInput(input);
  const fraction = match[2] ?? '';
  if (fraction.length > digits) {
    throw new EngineError('INVALID_AMOUNT', `"${input}" has more than ${digits} decimal places`, { input });
  }
  const value = BigInt(match[1] ?? '0') * 10n ** BigInt(digits) + BigInt((fraction || '0').padEnd(digits, '0') || '0');
  return toSafeNumber(negative ? -value : value, 'parsed amount');
}

function invalidInput(input: string): EngineError {
  return new EngineError('INVALID_AMOUNT', `Cannot parse amount "${input}"`, { input });
}

export interface FormatOptions {
  /** false → no symbol or code. Default: symbol when known, otherwise ISO code suffix. */
  symbol?: boolean;
  /** Drop ",00" for whole amounts (useful for large headline numbers). */
  trimZeroFraction?: boolean;
  signDisplay?: 'auto' | 'always' | 'never';
}

/**
 * Deterministic tr-TR formatting ("₺1.234,56"), independent of the device ICU
 * version, so tests and screenshots are stable.
 */
export function formatMinor(amount: Minor, currency: CurrencyCode, options: FormatOptions = {}): string {
  assertMinor(amount);
  const digits = minorDigits(currency);
  const negative = amount < 0;
  const abs = BigInt(Math.abs(amount));
  const factor = 10n ** BigInt(digits);
  const grouped = (abs / factor).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const fraction = digits > 0 ? (abs % factor).toString().padStart(digits, '0') : '';
  const showFraction = digits > 0 && !(options.trimZeroFraction && /^0+$/.test(fraction));
  const number = showFraction ? `${grouped},${fraction}` : grouped;
  let body: string;
  if (options.symbol === false) body = number;
  else {
    const symbol = currencySymbol(currency);
    body = symbol ? `${symbol}${number}` : `${number} ${currency}`;
  }
  const signDisplay = options.signDisplay ?? 'auto';
  if (negative && signDisplay !== 'never') return `-${body}`;
  if (!negative && amount !== 0 && signDisplay === 'always') return `+${body}`;
  return body;
}
