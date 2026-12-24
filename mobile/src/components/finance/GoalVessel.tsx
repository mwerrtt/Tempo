import type { GoalStatus } from '@tempo/financial-engine';
import { useId } from 'react';
import Svg, { ClipPath, Defs, G, Path, Rect } from 'react-native-svg';

import { useTheme } from '../../theme/ThemeProvider';
import type { BadgeTone } from '../ui/Badge';

export const GOAL_TONE: Record<GoalStatus, BadgeTone> = { complete: 'ok', on_track: 'ok', at_risk: 'warn', off_track: 'bad', unscheduled: 'neutral' };

const VESSEL = 'M22 12h76l-8 108a8 8 0 01-8 7.5H38a8 8 0 01-8-7.5z';
const TOP = 14;
const BOTTOM = 120;

/** Hedef kabı (önizleme `vessel`): su düzeyi birikim oranıdır. Metin her zaman yanında yazar. */
export function GoalVessel({ percent, size = 96 }: { percent: number; size?: number }) {
  const { color } = useTheme();
  const id = `vessel-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const level = Math.max(0, Math.min(100, percent));
  const y = BOTTOM - ((BOTTOM - TOP) * level) / 100;
  return (
    <Svg width={size} height={size * 1.1} viewBox="0 0 120 132" accessible={false}>
      <Defs>
        <ClipPath id={id}>
          <Path d={VESSEL} />
        </ClipPath>
      </Defs>
      {level > 0 ? (
        <G clipPath={`url(#${id})`}>
          <Rect x={0} y={y} width={120} height={132 - y} fill={color.chart.goalWater} />
        </G>
      ) : null}
      <Path d={VESSEL} fill="none" stroke={color.chart.goalVessel} strokeWidth={3} strokeLinejoin="round" />
    </Svg>
  );
}
