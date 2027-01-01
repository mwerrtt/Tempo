import type { DebtStatus } from '@tempo/financial-engine';

import type { BadgeTone } from '../ui/Badge';

export const DEBT_TONE: Record<DebtStatus, BadgeTone> = { open: 'neutral', partially_paid: 'info', settled: 'ok', overdue: 'bad' };
