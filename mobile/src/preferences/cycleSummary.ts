import { addDays, cycleFor, dayOfCycle, daysRemaining, type LocalDate } from '@tempo/financial-engine';

import type { CycleSettings } from '../data/account';

export interface CycleSummary {
  start: LocalDate;
  /** Dahil son gün (motorun `end` değeri hariçtir). */
  lastDay: LocalDate;
  lengthDays: number;
  day: number;
  daysToPayday: number;
}

/**
 * Maaş döneminin özeti; tüm hesap finans motorundan gelir (CLAUDE.md: ekrandaki
 * rakamlar motordan). Resmî tatil takvimi henüz yok; yalnızca hafta sonu kaydırılır.
 */
export function cycleSummary(settings: CycleSettings, today: LocalDate): CycleSummary {
  const cycle = cycleFor({ type: 'monthly', payday: settings.payday, adjust: settings.adjust }, today);
  return {
    start: cycle.start,
    lastDay: addDays(cycle.end, -1),
    lengthDays: cycle.lengthDays,
    day: dayOfCycle(cycle, today),
    daysToPayday: daysRemaining(cycle, today),
  };
}
