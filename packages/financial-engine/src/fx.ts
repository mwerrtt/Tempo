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
  /** ISO 8601 instant with Z or ±HH:MM offset, when the rate was observed. */
  observedAt: string;
  source: RateSource;
  /** Attribution label for provider/official rates. Never user data. */
  sourceLabel?: string;
}

const INSTANT = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?(?:Z|([+-])(\d{2}):(\d{2}))$/;

/** Minutes since the Unix epoch for a strict ISO 8601 instant. Deterministic, no device time zone. */
export function instantToEpochMinutes(value: string): number {
  const m = INSTANT.exec(value);
  if (!m) throw new EngineError('INVALID_DATE', `Invalid instant "${value}" (expected ISO 8601 with Z or offset)`, { value });
  const [, y, mo, d, h, mi, , sign, oh, om] = m;
  const year = Number(y), month = Number(mo), day = Number(d), hour = Number(h), minute = Number(mi);
  const ms = Date.UTC(year, month - 1, day, hour, minute);
  const back = new Date(ms);
  if (back.getUTCFullYear() !== year || back.getUTCMonth() !== month - 1 || back.getUTCDate() !== day || hour > 23 || minute > 59) {
    throw new EngineError('INVALID_DATE', `Invalid instant "${value}"`, { value });
  }
  const offset = sign ? (sign === '+' ? 1 : -1) * (Number(oh) * 60 + Number(om)) : 0;
  return ms / 60_000 - offset;
}

export function assertRateSnapshot(snapshot: RateSnapshot): RateSnapshot {
  assertCurrency(snapshot.base);
  assertCurrency(snapshot.quote);
  if (snapshot.base === snapshot.quote) {
    throw new EngineError('INVALID_RATE', 'a rate snapshot needs two different currencies', { base: snapshot.base });
  }
  const { numerator } = parseDecimal(snapshot.rate);
  if (numerator === 0n) throw new EngineError('INVALID_RATE', 'rate must be > 0', { rate: snapshot.rate });
  instantToEpochMinutes(snapshot.observedAt);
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
 * Latest snapshot for the pair (either direction) observed at or before `asOf`.
 * Snapshots from after `asOf` are ignored, so a past valuation is reproducible.
 */
export function pickRate(
  snapshots: readonly RateSnapshot[],
  from: CurrencyCode,
  to: CurrencyCode,
  asOf: string,
): RateSnapshot | null {
  const limit = instantToEpochMinutes(asOf);
  let best: RateSnapshot | null = null;
  let bestAt = -Infinity;
  for (const s of snapshots) {
    if (!covers(s, from, to)) continue;
    const at = instantToEpochMinutes(s.observedAt);
    if (at <= limit && at > bestAt) {
      best = s;
      bestAt = at;
    }
  }
  return best;
}

export type RateFreshness = 'fresh' | 'stale';

/** A rate older than `maxAgeMinutes` at `asOf` is stale: still usable, but the UI must say so. */
export function classifyRate(snapshot: RateSnapshot, asOf: string, maxAgeMinutes: number): RateFreshness {
  if (!Number.isInteger(maxAgeMinutes) || maxAgeMinutes < 0) {
    throw new EngineError('INVALID_INPUT', 'maxAgeMinutes must be a non-negative integer');
  }
  const age = instantToEpochMinutes(asOf) - instantToEpochMinutes(snapshot.observedAt);
  if (age < 0) throw new EngineError('INVALID_RATE', 'rate was observed after the valuation time', { observedAt: snapshot.observedAt, asOf });
  return age > maxAgeMinutes ? 'stale' : 'fresh';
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
  instantToEpochMinutes(asOf);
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
 * Converts once and freezes the result together with its rate snapshot. Store
 * every field; later valuations use valueHoldings and never rewrite this.
 */
export function bookConversion(
  amount: Minor,
  from: CurrencyCode,
  to: CurrencyCode,
  snapshot: RateSnapshot,
  bookedAt: string,
  mode: RoundingMode = 'half_even',
): BookedConversion {
  instantToEpochMinutes(bookedAt);
  const value = convertWithSnapshot(amount, from, to, snapshot, mode);
  return Object.freeze({
    kind: 'booked' as const,
    original: Object.freeze({ amount, currency: from }),
    converted: Object.freeze({ amount: value, currency: to }),
    rate: Object.freeze({ ...snapshot }),
    bookedAt,
  });
}
