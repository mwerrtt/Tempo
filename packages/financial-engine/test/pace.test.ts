import { describe, expect, it } from 'vitest';
import { computePace, EngineError, type PaceInput } from '../src';

const cycle = { start: '2026-11-22', end: '2026-12-22', lengthDays: 30 };
const day = (n: number) => {
  const d = new Date(Date.UTC(2026, 10, 22 + n - 1));
  return d.toISOString().slice(0, 10);
};
const pace = (actual: number, dayNumber: number, extra: Partial<PaceInput> = {}) =>
  computePace({ pool: 1_200_000, exemptSpent: 0, pacedSpent: actual, cycle, today: day(dayNumber), ...extra });

describe('spending pace', () => {
  it('spec §10: 6.000 spent where 4.000 was expected after 10 days → at risk, with a recovery plan', () => {
    const p = pace(600_000, 10);
    expect(p.expectedByNow).toBe(400_000);
    expect(p.ratio).toBe(1.5);
    expect(p.state).toBe('at_risk');
    expect(p.recoveryDaily).toBe(30_000); // 6.000 left over 20 days
    expect(p.projectedOvershoot).toBe(600_000);
  });

  it('treats small deviations as noise', () => {
    expect(pace(420_000, 10).state).toBe('on_pace');
  });

  it('reports flexibility when below pace', () => {
    const p = pace(200_000, 10);
    expect(p.state).toBe('below');
    expect(p.flex).toBe(200_000);
  });

  it('detects above pace', () => {
    expect(pace(480_000, 10).state).toBe('above');
  });

  it('detects an exceeded budget', () => {
    expect(pace(1_250_000, 20).state).toBe('exceeded');
  });

  it('softens "at risk" in the first days of the cycle', () => {
    expect(pace(200_000, 2).state).toBe('above');
  });

  it('escalates to at risk late in the cycle when recovery is unrealistic', () => {
    const p = pace(1_165_000, 28);
    expect(p.recoveryDaily).toBe(17_500);
    expect(p.state).toBe('at_risk');
  });

  it('uses configurable thresholds', () => {
    expect(pace(450_000, 10).state).toBe('above');
    expect(pace(450_000, 10, { thresholds: { above: 1.2 } }).state).toBe('on_pace');
  });

  it('measures against the pool after exempt spending', () => {
    const p = pace(300_000, 10, { exemptSpent: 300_000 });
    expect(p.effectivePool).toBe(900_000);
    expect(p.state).toBe('on_pace');
  });

  it('supports weighted planned curves', () => {
    const weights = Array.from({ length: 30 }, (_, i) => (i % 7 >= 5 ? 2 : 1));
    expect(pace(0, 1, { dayWeights: weights }).expectedByNow).toBeGreaterThan(0);
    expect(() => pace(0, 1, { dayWeights: [1, 2] })).toThrow(EngineError);
  });
});
