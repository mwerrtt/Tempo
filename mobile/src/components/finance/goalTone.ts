import type { GoalStatus } from '@tempo/financial-engine';

import type { BadgeTone } from '../ui/Badge';

/** Hedef durumunun rozet tonu; anlamı rozetin metni taşır. */
export const GOAL_TONE: Record<GoalStatus, BadgeTone> = { complete: 'ok', on_track: 'ok', at_risk: 'warn', off_track: 'bad', unscheduled: 'neutral' };
