import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Animated } from 'react-native';

import { SwingingMark, swingGeometry } from '../components/SwingingMark';
import { ThemeProvider } from '../theme/ThemeProvider';

const valueOf = (v: Animated.Value) => (v as unknown as { __getValue(): number }).__getValue();
const touch = (locationX: number, locationY: number, timestamp: number) => ({ nativeEvent: { locationX, locationY, timestamp } });

describe('sallanan logo', () => {
  it.each([
    ['iPhone SE', 375, 340],
    ['iPhone 17', 402, 470],
    ['iPhone 17 Pro Max', 440, 540],
    ['çok kısa alan', 375, 220],
  ])('%s: para ve çubuklar alana sığar', (_, width, height) => {
    const g = swingGeometry(width, height);
    const reach = Math.sin((g.maxAngle * Math.PI) / 180) * 232 * g.u + 46 * g.u;
    expect(g.maxAngle).toBeGreaterThan(20);
    expect(reach).toBeLessThanOrEqual(width / 2);
    expect(23 * g.u + g.inner + 56 * g.u).toBeLessThanOrEqual(height + 0.001);
    expect(g.beats[0]).toBeCloseTo(-g.beats.at(-1)!);
    expect(g.beats).toContain(0);
  });

  it('çekince zemin değeri açıyla artar, en geniş açıda 1 olur; hareket azaltma açıkken bırakınca hemen durur', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const energy = new Animated.Value(0);
    await render(
      <ThemeProvider initialPreference="light">
        <SwingingMark width={402} height={470} energy={energy} />
      </ThemeProvider>,
    );
    await act(async () => {});
    expect(valueOf(energy)).toBe(0);
    const mark = screen.getByTestId('swinging-mark', { includeHiddenElements: true });

    await fireEvent(mark, 'responderGrant', touch(201, 320, 1000));
    await fireEvent(mark, 'responderMove', touch(251, 320, 1050));
    const some = valueOf(energy);
    expect(some).toBeGreaterThan(0);
    expect(some).toBeLessThan(1);
    await fireEvent(mark, 'responderMove', touch(400, 200, 1100));
    expect(valueOf(energy)).toBe(1);

    await fireEvent(mark, 'responderRelease', touch(400, 200, 1300));
    expect(valueOf(energy)).toBe(0);
  });
});
