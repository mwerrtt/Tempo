import { describe, expect, it } from 'vitest';
import {
  EngineError, allocate, allocateEvenly, assertMinor, convert, formatMinor, mulDiv, parseMajor, percentOf, sumMinor,
} from '../src';

describe('allocate', () => {
  it('always sums exactly to the total and is deterministic', () => {
    expect(allocate(10_000, [1, 1, 1])).toEqual([3_334, 3_333, 3_333]);
    expect(allocate(-10_000, [1, 1, 1])).toEqual([-3_334, -3_333, -3_333]);
    expect(allocate(100, [0, 1, 1])).toEqual([0, 50, 50]);
    expect(allocate(5, [1, 1, 1, 1, 1, 1, 1])).toEqual([1, 1, 1, 1, 1, 0, 0]);
    expect(allocateEvenly(0, 3)).toEqual([0, 0, 0]);
  });

  it('gives the leftover to the largest remainder', () => {
    // 10001 × 50% = 5000.5, × 30% = 3000.3, × 20% = 2000.2
    expect(allocate(10_001, [5_000, 3_000, 2_000])).toEqual([5_001, 3_000, 2_000]);
  });

  it('rejects invalid weights', () => {
    expect(() => allocate(100, [])).toThrow(EngineError);
    expect(() => allocate(100, [0, 0])).toThrow(/zero/);
    expect(() => allocate(100, [1, -1])).toThrow(EngineError);
    expect(() => allocate(100, [0.5, 1])).toThrow(EngineError);
  });
});

describe('mulDiv rounding', () => {
  it('supports explicit rounding modes', () => {
    expect(mulDiv(5, 1, 2)).toBe(2); // 2.5 → 2 (half even)
    expect(mulDiv(15, 1, 2)).toBe(8); // 7.5 → 8 (half even)
    expect(mulDiv(-15, 1, 2)).toBe(-8);
    expect(mulDiv(25, 1, 10, 'half_up')).toBe(3);
    expect(mulDiv(-15, 1, 2, 'floor')).toBe(-8);
    expect(mulDiv(-15, 1, 2, 'ceil')).toBe(-7);
    expect(mulDiv(-15, 1, 2, 'trunc')).toBe(-7);
    expect(mulDiv(1_300_000, 1, 30, 'floor')).toBe(43_333);
    expect(percentOf(10_000, 1_850)).toBe(1_850);
  });

  it('never returns negative zero', () => {
    expect(Object.is(mulDiv(-1, 1, 3), 0)).toBe(true);
  });
});

describe('safe integer guard', () => {
  it('rejects floats and overflow', () => {
    expect(() => assertMinor(0.1)).toThrow(EngineError);
    expect(() => sumMinor([Number.MAX_SAFE_INTEGER, 1])).toThrow(/overflow/);
    expect(() => mulDiv(Number.MAX_SAFE_INTEGER, 2, 1)).toThrow(/overflow/);
  });
});

describe('parseMajor (Turkish input)', () => {
  it('parses Turkish formatted amounts', () => {
    expect(parseMajor('1.234,56', 'TRY')).toBe(123_456);
    expect(parseMajor('12,5', 'TRY')).toBe(1_250);
    expect(parseMajor('1.250', 'TRY')).toBe(125_000);
    expect(parseMajor('12.5', 'TRY')).toBe(1_250);
    expect(parseMajor('₺ 2.500', 'TRY')).toBe(250_000);
    expect(parseMajor('2500 TL', 'TRY')).toBe(250_000);
    expect(parseMajor('-45', 'TRY')).toBe(-4_500);
    expect(parseMajor('1,234.56', 'USD', 'en')).toBe(123_456);
  });

  it('refuses ambiguous or over-precise input instead of rounding', () => {
    expect(() => parseMajor('0,005', 'TRY')).toThrow(/decimal places/);
    expect(() => parseMajor('1,2,3', 'TRY')).toThrow(EngineError);
    expect(() => parseMajor('12.34.5', 'TRY')).toThrow(EngineError);
    expect(() => parseMajor('abc', 'TRY')).toThrow(EngineError);
  });
});

describe('formatMinor (tr-TR)', () => {
  it('formats deterministically', () => {
    expect(formatMinor(123_456, 'TRY')).toBe('₺1.234,56');
    expect(formatMinor(1_300_000, 'TRY', { trimZeroFraction: true })).toBe('₺13.000');
    expect(formatMinor(43_333, 'TRY', { trimZeroFraction: true })).toBe('₺433,33');
    expect(formatMinor(-4_500, 'TRY')).toBe('-₺45,00');
    expect(formatMinor(500, 'TRY', { signDisplay: 'always' })).toBe('+₺5,00');
    expect(formatMinor(123_456, 'MKD')).toBe('1.234,56 MKD');
    expect(formatMinor(1_000, 'JPY')).toBe('¥1.000');
    expect(formatMinor(123_456, 'TRY', { symbol: false })).toBe('1.234,56');
  });
});

describe('convert', () => {
  it('converts with an exact rate snapshot and minor-unit scaling', () => {
    expect(convert(10_000, 'USD', 'TRY', '38.4521')).toBe(384_521);
    expect(convert(1_000, 'JPY', 'TRY', '0.2541')).toBe(25_410);
    expect(convert(100, 'TRY', 'USD', '0.026')).toBe(3); // 2.6 cents → 3
    expect(convert(5_000, 'TRY', 'TRY', '1')).toBe(5_000);
  });

  it('rejects bad rates', () => {
    expect(() => convert(100, 'USD', 'TRY', '-1')).toThrow(EngineError);
    expect(() => convert(100, 'USD', 'TRY', '0')).toThrow(EngineError);
    expect(() => convert(100, 'TRY', 'TRY', '1.5')).toThrow(EngineError);
    expect(() => convert(100, 'usd', 'TRY', '1')).toThrow(EngineError);
  });
});
