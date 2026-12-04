import { assertCurrency, minorDigits, type CurrencyCode } from './currency';
import { EngineError } from './errors';
import { assertMinor, convert, divRound, parseDecimal, sumMinor, toSafeNumber, type Minor, type RoundingMode } from './money';

/**
 * Exchange-rate foundations (ADR-029). No provider, no network: rates enter as
 * snapshots (manual entry today; a licensed provider may be added after
 * evaluation and approval). Two kinds of value are kept apart:
 *
 *  - booked: the converted amount stored with a record at the moment it was
 *    created. It never changes when rates move (historical invariance).
 *  - indicative: today's valuation of holdings in the reporting currency.
 *    It is recomputed, labelled with its valuation time, and never written back.
 */

export type RateSource = 'manual' | 'provider' | 'official';

export interface RateSnapshot {
  /** Direction: 1 unit of `base` = `rate` units of `quote`. */
  base: CurrencyCode;
  quote: CurrencyCode;
  /** Positive decimal string, at most 12 decimals (same limit as SQL numeric(24,12)). */
  rate: string;
  /** ISO 8601 instant (seconds and up to 6 fraction digits allowed) with Z or ±HH:MM offset, when the rate was observed. */
  observedAt: string;
  source: RateSource;
  /** Attribution label for provider/official rates. Never user data. */
  sourceLabel?: string;
}

/**
 * Strict ISO 8601 / RFC 3339 instant: date, `T`, hours and minutes, optional
 * seconds with up to 6 fraction digits (Postgres timestamptz precision), then
 * `Z` or a ±HH:MM offset. No space separator, no lowercase `z`.
 */
const INSTANT = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,6}))?)?(?:Z|([+-])(\d{2}):(\d{2}))$/;

/** Offsets in use world-wide run from UTC−12:00 to UTC+14:00. */
const MAX_OFFSET_MINUTES = { '+': 14 * 60, '-': 12 * 60 } as const;

interface ParsedInstant {
  /** Whole milliseconds since the Unix epoch (UTC). */
  epochMs: number;
  /** Exact microseconds since the Unix epoch (UTC); used for ordering. */
  epochMicros: bigint;
}

function invalidInstant(value: unknown, reason: string): EngineError {
  return new EngineError('INVALID_DATE', `Invalid instant "${String(value)}": ${reason}`, { value });
}

function parseInstant(value: string): ParsedInstant {
  const m = typeof value === 'string' ? INSTANT.exec(value) : null;
  if (!m) throw invalidInstant(value, 'expected ISO 8601 with Z or ±HH:MM offset');
  const [, y, mo, d, h, mi, s = '0', frac = '', sign, oh, om] = m;
  const year = Number(y), month = Number(mo), day = Number(d);
  const hour = Number(h), minute = Number(mi), second = Number(s);
  if (hour > 23 || minute > 59 || second > 59) throw invalidInstant(value, 'time out of range');
  const ms = Date.UTC(year, month - 1, day, hour, minute, second);
  const back = new Date(ms);
  if (back.getUTCFullYear() !== year || back.getUTCMonth() !== month - 1 || back.getUTCDate() !== day) {
    throw invalidInstant(value, 'no such calendar date');
  }
  let offsetMinutes = 0;
  if (sign === '+' || sign === '-') {
    const hours = Number(oh), minutes = Number(om);
    if (minutes > 59) throw invalidInstant(value, 'offset minutes out of range');
    const total = hours * 60 + minutes;
    if (total > MAX_OFFSET_MINUTES[sign]) throw invalidInstant(value, 'offset beyond UTC−12:00…UTC+14:00');
    // ISO 8601 forbids −00:00 (RFC 3339 uses it for "offset unknown"): the instant would be ambiguous.
    if (sign === '-' && total === 0) throw invalidInstant(value, '−00:00 means an unknown offset');
    offsetMinutes = (sign === '+' ? 1 : -1) * total;
  }
  const epochMs = ms - offsetMinutes * 60_000;
  const micros = Number(frac.padEnd(6, '0'));
  return { epochMs, epochMicros: BigInt(epochMs) * 1000n + BigInt(micros) };
}

/**
 * Whole minutes since the Unix epoch for a strict ISO 8601 instant (seconds
 * are truncated). Deterministic, no device time zone. For ordering and ages
 * use compareInstants: it keeps seconds and fractions.
 */
export function instantToEpochMinutes(value: string): number {
  return Math.floor(parseInstant(value).epochMs / 60_000);
}

/** Exact microseconds since the Unix epoch; throws INVALID_DATE on a malformed instant. */
export function instantToEpochMicros(value: string): bigint {
  return parseInstant(value).epochMicros;
}

/** Chronological comparison of two instants, exact to the microsecond and independent of their offsets. */
export function compareInstants(a: string, b: string): -1 | 0 | 1 {
  const x = instantToEpochMicros(a), y = instantToEpochMicros(b);
  return x < y ? -1 : x > y ? 1 : 0;
}

export function assertRateSnapshot(snapshot: RateSnapshot): RateSnapshot {
  assertCurrency(snapshot.base);
  assertCurrency(snapshot.quote);
  if (snapshot.base === snapshot.quote) {
    throw new EngineError('INVALID_RATE', 'a rate snapshot needs two different currencies', { base: snapshot.base });
  }
  const { numerator } = parseDecimal(snapshot.rate);
  if (numerator === 0n) throw new EngineError('INVALID_RATE', 'rate must be > 0', { rate: snapshot.rate });
  instantToEpochMicros(snapshot.observedAt);
  if (!['manual', 'provider', 'official'].includes(snapshot.source)) {
    throw new EngineError('INVALID_RATE', `unknown rate source "${String(snapshot.source)}"`);
  }
  return snapshot;
}

function covers(snapshot: RateSnapshot, a: CurrencyCode, b: CurrencyCode): boolean {
  return (snapshot.base === a && snapshot.quote === b) || (snapshot.base === b && snapshot.quote === a);
}

/**
 * Converts with a snapshot in either direction. The reverse direction divides
 * by the stored rate exactly (BigInt) and rounds once; it never builds a
 * rounded inverse rate first.
 */
export function convertWithSnapshot(
  amount: Minor,
  from: CurrencyCode,
  to: CurrencyCode,
  snapshot: RateSnapshot,
  mode: RoundingMode = 'half_even',
): Minor {
  assertMinor(amount);
  assertRateSnapshot(snapshot);
  if (!covers(snapshot, from, to)) {
    throw new EngineError('CURRENCY_MISMATCH', `rate ${snapshot.base}/${snapshot.quote} cannot convert ${from} → ${to}`, {
      from, to, base: snapshot.base, quote: snapshot.quote,
    });
  }
  if (snapshot.base === from) return convert(amount, from, to, snapshot.rate, mode);
  const { numerator, denominator } = parseDecimal(snapshot.rate);
  const scaleTo = 10n ** BigInt(minorDigits(to));
  const scaleFrom = 10n ** BigInt(minorDigits(from));
  return toSafeNumber(divRound(BigInt(amount) * denominator * scaleTo, numerator * scaleFrom, mode), 'converted amount');
}

/**
 * Latest snapshot for the pair (either direction) observed at or before `asOf`,
 * compared exactly (seconds and fractions count). Snapshots from after `asOf`
 * are ignored, so a past valuation is reproducible. When two snapshots share
 * the same instant, the one later in the list (the later record) wins.
 */
export function pickRate(
  snapshots: readonly RateSnapshot[],
  from: CurrencyCode,
  to: CurrencyCode,
  asOf: string,
): RateSnapshot | null {
  const limit = instantToEpochMicros(asOf);
  let best: RateSnapshot | null = null;
  let bestAt: bigint | null = null;
  for (const s of snapshots) {
    if (!covers(s, from, to)) continue;
    const at = instantToEpochMicros(s.observedAt);
    if (at <= limit && (bestAt === null || at >= bestAt)) {
      best = s;
      bestAt = at;
    }
  }
  return best;
}

export type RateFreshness = 'fresh' | 'stale';

/**
 * A rate older than `maxAgeMinutes` at `asOf` is stale: still usable, but the
 * UI must say so. The age is exact: 4 min 1 s is older than 4 minutes.
 */
export function classifyRate(snapshot: RateSnapshot, asOf: string, maxAgeMinutes: number): RateFreshness {
  if (!Number.isInteger(maxAgeMinutes) || maxAgeMinutes < 0) {
    throw new EngineError('INVALID_INPUT', 'maxAgeMinutes must be a non-negative integer');
  }
  const age = instantToEpochMicros(asOf) - instantToEpochMicros(snapshot.observedAt);
  if (age < 0n) throw new EngineError('INVALID_RATE', 'rate was observed after the valuation time', { observedAt: snapshot.observedAt, asOf });
  return age > BigInt(maxAgeMinutes) * 60_000_000n ? 'stale' : 'fresh';
}

export interface Holding {
  amount: Minor;
  currency: CurrencyCode;
}

/** Exact per-currency subtotals. Different currencies are never added together. */
export function subtotalsByCurrency(holdings: readonly Holding[]): Holding[] {
  const map = new Map<CurrencyCode, Minor[]>();
  for (const h of holdings) {
    assertMinor(h.amount);
    assertCurrency(h.currency);
    const list = map.get(h.currency) ?? [];
    list.push(h.amount);
    map.set(h.currency, list);
  }
  return [...map.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([currency, amounts]) => ({ currency, amount: sumMinor(amounts) }));
}

/** Sums amounts that must share one currency; throws CURRENCY_MISMATCH otherwise. */
export function sumSameCurrency(holdings: readonly Holding[], currency: CurrencyCode): Minor {
  assertCurrency(currency);
  for (const h of holdings) {
    if (h.currency !== currency) {
      throw new EngineError('CURRENCY_MISMATCH', `cannot add ${h.currency} to ${currency} without conversion`, { expected: currency, got: h.currency });
    }
  }
  return sumMinor(holdings.map((h) => h.amount));
}

export interface ValuationLine {
  currency: CurrencyCode;
  /** Exact subtotal in its own currency. */
  amount: Minor;
  /** Indicative value in the reporting currency; null when no usable rate exists. */
  converted: Minor | null;
  rate: RateSnapshot | null;
  status: 'same_currency' | RateFreshness | 'missing';
}

export interface Valuation {
  kind: 'indicative';
  reportingCurrency: CurrencyCode;
  asOf: string;
  lines: ValuationLine[];
  /** Sum of every line in the reporting currency; null if any rate is missing. */
  total: Minor | null;
  /** Sum of the lines that could be converted. Shown only with a "missing rates" label. */
  convertedSubtotal: Minor;
  missing: CurrencyCode[];
  stale: CurrencyCode[];
}

/**
 * Indicative valuation of mixed-currency holdings (wallet list, net worth,
 * consolidated reports). Each currency is subtotalled exactly first, then
 * converted once. Missing rates leave `total` null instead of guessing.
 */
export function valueHoldings(
  holdings: readonly Holding[],
  reportingCurrency: CurrencyCode,
  snapshots: readonly RateSnapshot[],
  asOf: string,
  options: { maxAgeMinutes: number; mode?: RoundingMode },
): Valuation {
  assertCurrency(reportingCurrency);
  instantToEpochMicros(asOf);
  for (const s of snapshots) assertRateSnapshot(s);
  const lines: ValuationLine[] = subtotalsByCurrency(holdings).map(({ currency, amount }) => {
    if (currency === reportingCurrency) return { currency, amount, converted: amount, rate: null, status: 'same_currency' };
    const rate = pickRate(snapshots, currency, reportingCurrency, asOf);
    if (!rate) return { currency, amount, converted: null, rate: null, status: 'missing' };
    return {
      currency,
      amount,
      converted: convertWithSnapshot(amount, currency, reportingCurrency, rate, options.mode),
      rate,
      status: classifyRate(rate, asOf, options.maxAgeMinutes),
    };
  });
  const converted = lines.flatMap((l) => (l.converted === null ? [] : [l.converted]));
  const missing = lines.filter((l) => l.status === 'missing').map((l) => l.currency);
  return {
    kind: 'indicative',
    reportingCurrency,
    asOf,
    lines,
    total: missing.length === 0 ? sumMinor(converted) : null,
    convertedSubtotal: sumMinor(converted),
    missing,
    stale: lines.filter((l) => l.status === 'stale').map((l) => l.currency),
  };
}

export interface BookedConversion {
  readonly kind: 'booked';
  readonly original: Readonly<Holding>;
  readonly converted: Readonly<Holding>;
  readonly rate: Readonly<RateSnapshot>;
  readonly bookedAt: string;
}

/**
 * Converts once and freezes the result together with its rate snapshot. The
 * rate must have been observed at or before `bookedAt`. Store every field;
 * later valuations use valueHoldings and never rewrite this.
 */
export function bookConversion(
  amount: Minor,
  from: CurrencyCode,
  to: CurrencyCode,
  snapshot: RateSnapshot,
  bookedAt: string,
  mode: RoundingMode = 'half_even',
): BookedConversion {
  if (compareInstants(snapshot.observedAt, bookedAt) > 0) {
    throw new EngineError('INVALID_RATE', 'a conversion cannot be booked with a rate observed after it', {
      observedAt: snapshot.observedAt, bookedAt,
    });
  }
  const value = convertWithSnapshot(amount, from, to, snapshot, mode);
  return Object.freeze({
    kind: 'booked' as const,
    original: Object.freeze({ amount, currency: from }),
    converted: Object.freeze({ amount: value, currency: to }),
    rate: Object.freeze({ ...snapshot }),
    bookedAt,
  });
}
